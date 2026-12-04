import { describe, expect, it } from 'vitest'

import { tileCells, tileCount, tileGrid } from '../geo/tileGrid'

import {
  boundaryCells,
  clipEdgeToGrid,
  clipHalfPlane,
  edgesByRow,
  edgesOf,
  evenOddTest,
  fillTriangles,
  fillTrianglesIn,
  prepareFill,
} from './fillTriangles'

import type { FillGrid } from './fillTriangles'
import type { UvPoint } from '../data/coastlineSource'

const GRID: FillGrid = { segX: 8, segY: 8 }

/**
 * A ring from cell coordinates, as normalized `(u, v)` on {@link GRID}.
 * @param points - `[x, y]` pairs in cells
 * @returns the ring
 */
const ring = (...points: [number, number][]): UvPoint[] =>
  points.map(([x, y]) => ({ u: x / GRID.segX, v: y / GRID.segY }))

/**
 * The area of a fill, in square cells.
 * @param fill - flat `u, v`, three vertices per triangle
 * @returns the area
 */
function area(fill: Float32Array): number {
  let sum = 0
  for (let o = 0; o < fill.length; o += 6) {
    const ax = (fill[o] ?? 0) * GRID.segX
    const ay = (fill[o + 1] ?? 0) * GRID.segY
    const bx = (fill[o + 2] ?? 0) * GRID.segX
    const by = (fill[o + 3] ?? 0) * GRID.segY
    const cx = (fill[o + 4] ?? 0) * GRID.segX
    const cy = (fill[o + 5] ?? 0) * GRID.segY
    sum += Math.abs((bx - ax) * (cy - ay) - (cx - ax) * (by - ay)) / 2
  }
  return sum
}

/**
 * Whether every triangle of a fill lies in a single plane of the relief: all three vertices inside one
 * of the two triangles of one cell, within rounding.
 * @param fill - flat `u, v`
 * @returns `true` when every piece sits on one plane
 */
function everyPieceOnOnePlane(fill: Float32Array): boolean {
  const eps = 1e-4
  for (let o = 0; o < fill.length; o += 6) {
    const xs = [0, 2, 4].map((k) => (fill[o + k] ?? 0) * GRID.segX)
    const ys = [1, 3, 5].map((k) => (fill[o + k] ?? 0) * GRID.segY)
    const cx = xs.reduce((sum, x) => sum + x, 0) / 3
    const cy = ys.reduce((sum, y) => sum + y, 0) / 3
    const ix = Math.floor(cx)
    const iy = Math.floor(cy)
    // Written out here rather than asked of the module: three's PlaneGeometry splits a cell along the
    // diagonal from (ix, iy + 1) to (ix + 1, iy), so in cell-local s, t the planes are s + t ≤ 1 and ≥ 1.
    const local = xs.map((x, k) => [x - ix, (ys[k] ?? 0) - iy] as const)
    const inBox = local.every(([s, t]) => s >= -eps && t >= -eps && s <= 1 + eps && t <= 1 + eps)
    const fits =
      inBox &&
      (local.every(([s, t]) => s + t <= 1 + eps) || local.every(([s, t]) => s + t >= 1 - eps))
    if (!fits) return false
  }
  return true
}

/**
 * The area of a simple polygon by the shoelace formula — a reference independent of the module.
 * @param points - its vertices, in cells
 * @returns the area
 */
const shoelace = (points: [number, number][]): number =>
  Math.abs(
    points.reduce((sum, [x, y], i) => {
      const [nx, ny] = points[(i + 1) % points.length] ?? [0, 0]
      return sum + x * ny - nx * y
    }, 0)
  ) / 2

describe('fillTriangles', () => {
  describe('happy path', () => {
    it('fills a polygon with exactly its own area', () => {
      // A triangle cutting across cells at angles no grid line follows.
      const [fill] = fillTriangles([{ rings: [ring([0.3, 0.2], [6.7, 1.1], [2.2, 5.9])] }], GRID)
      const exact = Math.abs((6.7 - 0.3) * (5.9 - 0.2) - (2.2 - 0.3) * (1.1 - 0.2)) / 2
      expect(area(fill ?? new Float32Array())).toBeCloseTo(exact, 6)
    })

    it('lays every piece in one plane of the relief, so none floats or sinks', () => {
      const [fill] = fillTriangles([{ rings: [ring([0.3, 0.2], [6.7, 1.1], [2.2, 5.9])] }], GRID)
      expect(everyPieceOnOnePlane(fill ?? new Float32Array())).toBe(true)
    })

    it('gives a cell no border crosses the relief own two triangles, split as PlaneGeometry splits it', () => {
      const [fill] = fillTriangles([{ rings: [ring([0, 0], [3, 0], [3, 3], [0, 3])] }], GRID)
      // The centre cell (1, 1) is whole: a, b, d then b, c, d — the diagonal from (1, 2) to (2, 1).
      const cell = [1, 1, 1, 2, 2, 1, 1, 2, 2, 2, 2, 1].map((n, k) =>
        k % 2 === 0 ? n / GRID.segX : n / GRID.segY
      )
      const triangles = Array.from({ length: (fill?.length ?? 0) / 12 }, (_, t) =>
        Array.from(fill?.slice(t * 12, t * 12 + 12) ?? [])
      )
      expect(
        triangles.some((tris) => tris.every((value, k) => Math.abs(value - (cell[k] ?? 0)) < 1e-6))
      ).toBe(true)
    })
  })

  describe('variants', () => {
    it('leaves a hole empty', () => {
      const outer = ring([0, 0], [6, 0], [6, 6], [0, 6])
      const hole = ring([2, 2], [4, 2], [4, 4], [2, 4])
      const [fill] = fillTriangles([{ rings: [outer, hole] }], GRID)
      expect(area(fill ?? new Float32Array())).toBeCloseTo(36 - 4, 6)
    })

    it('fills an island inside a hole, two levels down', () => {
      const outer = ring([0, 0], [7, 0], [7, 7], [0, 7])
      const hole = ring([1, 1], [6, 1], [6, 6], [1, 6])
      const island = ring([2.5, 2.5], [4.5, 2.5], [4.5, 4.5], [2.5, 4.5])
      const [fill] = fillTriangles([{ rings: [outer, hole, island] }], GRID)
      expect(area(fill ?? new Float32Array())).toBeCloseTo(49 - 25 + 4, 6)
    })

    it('fills four nested rings by the even-odd rule: in, out, in, out', () => {
      const [fill] = fillTriangles(
        [
          {
            rings: [
              ring([0, 0], [8, 0], [8, 8], [0, 8]),
              ring([1, 1], [7, 1], [7, 7], [1, 7]),
              ring([2, 2], [6, 2], [6, 6], [2, 6]),
              ring([3, 3], [5, 3], [5, 5], [3, 5]),
            ],
          },
        ],
        GRID
      )
      expect(area(fill ?? new Float32Array())).toBeCloseTo(64 - 36 + 16 - 4, 6)
    })

    it('fills two separate rings of one polity, its mainland and an island', () => {
      const [fill] = fillTriangles(
        [{ rings: [ring([0, 0], [2, 0], [2, 2], [0, 2]), ring([5, 5], [6.5, 5], [6.5, 6.5])] }],
        GRID
      )
      expect(area(fill ?? new Float32Array())).toBeCloseTo(4 + 1.125, 6)
    })

    it('leaves empty what two overlapping rings of one polity cover twice, by the even-odd rule', () => {
      // Two squares overlapping on [2, 4] × [2, 4]: a triangulator counts the overlap twice; the even-odd
      // rule — the editor's — leaves it empty.
      const a = ring([0, 0], [4, 0], [4, 4], [0, 4])
      const b = ring([2, 2], [6, 2], [6, 6], [2, 6])
      const [fill] = fillTriangles([{ rings: [a, b] }], GRID)
      expect(area(fill ?? new Float32Array())).toBeCloseTo(16 + 16 - 2 * 4, 6)
    })

    it('fills a ring that crosses itself by the even-odd rule, exactly', () => {
      // A bowtie off the grid lines: two lobes meeting where the diagonals cross, at (3.5, 3.5). A
      // triangulator gets this wrong — the first version of this module did.
      const bowtie = ring([1.2, 1.3], [5.8, 5.7], [5.8, 1.3], [1.2, 5.7])
      const [fill] = fillTriangles([{ rings: [bowtie] }], GRID)
      // The crossing point of the two diagonals, then the two triangles left and right of it.
      const cx = 3.5
      const lobe = ((5.7 - 1.3) * (cx - 1.2)) / 2
      expect(area(fill ?? new Float32Array())).toBeCloseTo(2 * lobe, 6)
    })

    it('fills nothing where two identical rings cancel, as the even-odd rule does', () => {
      const square = ring([1, 1], [4, 1], [4, 4], [1, 4])
      expect(fillTriangles([{ rings: [square, square] }], GRID)[0]?.length).toBe(0)
    })

    it('keeps the polities in the order given, one fill each', () => {
      const fills = fillTriangles(
        [
          { rings: [ring([0, 0], [1, 0], [1, 1], [0, 1])] },
          { rings: [ring([4, 4], [6, 4], [6, 6], [4, 6])] },
        ],
        GRID
      )
      expect(fills.map((fill) => area(fill))).toEqual([
        expect.closeTo(1, 6) as unknown as number,
        expect.closeTo(4, 6) as unknown as number,
      ])
    })
  })

  describe('managed errors', () => {
    it('returns an empty fill for a polity with no ring', () => {
      expect(fillTriangles([{ rings: [] }], GRID)[0]?.length).toBe(0)
    })

    it('ignores a ring too short to enclose anything', () => {
      const [fill] = fillTriangles([{ rings: [ring([1, 1], [3, 3])] }], GRID)
      expect(fill?.length).toBe(0)
    })

    it('reads a ring that repeats its first vertex at the end like one that does not', () => {
      const open = fillTriangles([{ rings: [ring([0, 0], [3, 0], [3, 3])] }], GRID)[0]
      const closed = fillTriangles([{ rings: [ring([0, 0], [3, 0], [3, 3], [0, 0])] }], GRID)[0]
      expect(area(closed ?? new Float32Array())).toBeCloseTo(area(open ?? new Float32Array()), 9)
    })
  })

  describe('unmanaged errors', () => {
    it('finishes at once on an aberrant coordinate, filling only what lies on the grid', () => {
      // The year schema accepts any finite number; one vertex at 1e9 must not make a walk run for a
      // billion steps (session review SEC-001).
      const started = performance.now()
      const [fill] = fillTriangles([{ rings: [ring([1, 1], [1e9, 1], [1, 1e9])] }], GRID)
      expect(performance.now() - started).toBeLessThan(5000)
      // The hypotenuse runs far beyond the grid: what lies on it is x ≥ 1, y ≥ 1, a 7 × 7 square.
      expect(area(fill ?? new Float32Array())).toBeCloseTo(49, 6)
    })
  })

  describe('edge cases', () => {
    it('fills a large slanted polygon exactly, whole cells meeting cut ones along every edge', () => {
      const points: [number, number][] = [
        [0.3, 0.6],
        [7.7, 2.1],
        [5.2, 7.4],
      ]
      const [fill] = fillTriangles([{ rings: [ring(...points)] }], GRID)
      expect(area(fill ?? new Float32Array())).toBeCloseTo(shoelace(points), 6)
    })

    it('fills exactly a ring with a vertex on a row centre line and an edge through a cell centre', () => {
      // (2.5, 3.5) is a cell centre and lies on row 3's centre line; the edge from (0.5, 1.5) to
      // (6.5, 7.5) runs through the centres of a whole diagonal of cells.
      const points: [number, number][] = [
        [0.5, 1.5],
        [6.5, 7.5],
        [2.5, 3.5],
        [1.2, 6.8],
      ]
      const [fill] = fillTriangles([{ rings: [ring(...points)] }], GRID)
      expect(area(fill ?? new Float32Array())).toBeCloseTo(shoelace(points), 6)
    })

    it('cuts a polygon off at the edge of the grid', () => {
      const [fill] = fillTriangles([{ rings: [ring([6, 6], [10, 6], [10, 10], [6, 10])] }], GRID)
      expect(area(fill ?? new Float32Array())).toBeCloseTo(4, 6)
    })

    it('fills a polygon smaller than a cell', () => {
      const [fill] = fillTriangles([{ rings: [ring([3.2, 3.2], [3.4, 3.2], [3.3, 3.4])] }], GRID)
      expect(area(fill ?? new Float32Array())).toBeCloseTo(0.02, 6)
      expect(everyPieceOnOnePlane(fill ?? new Float32Array())).toBe(true)
    })

    it('fills a polygon flush with the far edge of the grid', () => {
      const [fill] = fillTriangles([{ rings: [ring([5, 5], [8, 5], [8, 8], [5, 8])] }], GRID)
      expect(area(fill ?? new Float32Array())).toBeCloseTo(9, 6)
    })

    it('fills nothing for a polygon wholly off the grid', () => {
      const [fill] = fillTriangles([{ rings: [ring([9, 9], [12, 9], [12, 12])] }], GRID)
      expect(fill?.length).toBe(0)
    })

    it('fills a polygon whose edges run along the grid lines', () => {
      const [fill] = fillTriangles([{ rings: [ring([2, 2], [5, 2], [5, 5], [2, 5])] }], GRID)
      expect(area(fill ?? new Float32Array())).toBeCloseTo(9, 6)
      expect(everyPieceOnOnePlane(fill ?? new Float32Array())).toBe(true)
    })
  })
})

describe('clipHalfPlane', () => {
  it('keeps the side where the expression is positive, cutting at the line', () => {
    // The unit square, cut by x ≤ 0.5 (−x + 0.5 ≥ 0).
    const out = clipHalfPlane([0, 0, 1, 0, 1, 1, 0, 1], -1, 0, 0.5)
    expect(Math.max(...out.filter((_, k) => k % 2 === 0))).toBeCloseTo(0.5, 9)
  })

  it('returns nothing when the polygon is wholly on the other side', () => {
    expect(clipHalfPlane([0, 0, 1, 0, 1, 1], 1, 0, -2)).toEqual([])
  })
})

describe('boundaryCells', () => {
  it('marks every cell an edge passes through, a steep diagonal included', () => {
    const cells = boundaryCells(edgesOf([[0.5, 0.5, 3.5, 2.5, 0.5, 2.5]]), GRID)
    // The long edge from (0.5, 0.5) to (3.5, 2.5) crosses cells (1, 0), (1, 1), (2, 1), (3, 2).
    for (const [x, y] of [
      [1, 0],
      [1, 1],
      [2, 1],
      [3, 2],
    ] as const)
      expect(cells.has(y * GRID.segX + x)).toBe(true)
    // …and none the triangle stays clear of.
    expect(cells.has(0 * GRID.segX + 6)).toBe(false)
    expect(cells.has(6 * GRID.segX + 1)).toBe(false)
  })
})

describe('clipEdgeToGrid', () => {
  it('keeps the part of an edge inside the grid and drops one that misses it', () => {
    expect(clipEdgeToGrid([-4, 4, 12, 4], GRID)).toEqual([0, 4, 8, 4])
    expect(clipEdgeToGrid([-4, -1, -1, -4], GRID)).toBeNull()
  })
})

const test = (rings: number[][]): ((x: number, y: number) => boolean) =>
  evenOddTest(edgesByRow(edgesOf(rings), GRID))

describe('evenOddTest', () => {
  it('says inside for one ring around the point and outside for two', () => {
    const square = [0, 0, 4, 0, 4, 4, 0, 4]
    const inner = [1, 1, 3, 1, 3, 3, 1, 3]
    expect(test([square])(2, 2)).toBe(true)
    expect(test([square, inner])(2, 2)).toBe(false)
    expect(test([square, inner])(0.5, 2)).toBe(true)
  })
})

/**
 * A fill's triangles as sorted texts, one per triangle — to compare two cuts whatever their order.
 * @param fill - flat `u, v`, three vertices per triangle
 * @returns the triangles
 */
function trianglesOf(fill: Float32Array): string[] {
  const out: string[] = []
  for (let o = 0; o < fill.length; o += 6) out.push(Array.from(fill.slice(o, o + 6)).join(' '))
  return out.sort()
}

/**
 * A polity cut tile by tile, its tiles' triangles put together.
 * @param rings - the polity's rings
 * @param size - cells along a tile's side
 * @returns every tile's triangles
 */
function cutByTiles(rings: UvPoint[][], size: number): string[] {
  const tiles = tileGrid(GRID, size)
  const prepared = prepareFill({ rings }, GRID)
  const all: string[] = []
  for (let tile = 0; tile < tileCount(tiles); tile++)
    all.push(...trianglesOf(fillTrianglesIn(prepared, GRID, tileCells(tiles, tile))))
  return all.sort()
}

describe('fillTrianglesIn', () => {
  /** A triangle no grid line follows, across several tiles. */
  const SLANTED = [ring([0.3, 0.2], [6.7, 1.1], [2.2, 5.9])]

  describe('happy path', () => {
    it('cuts, tile by tile, the very triangles of the whole cut', () => {
      const [whole] = fillTriangles([{ rings: SLANTED }], GRID)

      expect(cutByTiles(SLANTED, 2)).toEqual(trianglesOf(whole ?? new Float32Array()))
    })

    it('keeps every triangle of a tile inside the tile', () => {
      const tiles = tileGrid(GRID, 4)
      const prepared = prepareFill({ rings: SLANTED }, GRID)
      const cells = tileCells(tiles, 1)
      const fill = fillTrianglesIn(prepared, GRID, cells)

      expect(fill.length).toBeGreaterThan(0)
      for (let o = 0; o < fill.length; o += 2) {
        expect((fill[o] ?? 0) * GRID.segX).toBeGreaterThanOrEqual(cells.x0 - 1e-6)
        expect((fill[o] ?? 0) * GRID.segX).toBeLessThanOrEqual(cells.x1 + 1e-6)
        expect((fill[o + 1] ?? 0) * GRID.segY).toBeGreaterThanOrEqual(cells.y0 - 1e-6)
        expect((fill[o + 1] ?? 0) * GRID.segY).toBeLessThanOrEqual(cells.y1 + 1e-6)
      }
    })
  })

  describe('variants', () => {
    it.each([1, 2, 3, 4, 8])(
      'holds for tiles of %i cells, the narrower last ones included',
      (size) => {
        const [whole] = fillTriangles([{ rings: SLANTED }], GRID)

        expect(cutByTiles(SLANTED, size)).toEqual(trianglesOf(whole ?? new Float32Array()))
      }
    )

    it('holds for a polity with a hole', () => {
      const rings = [
        ring([0.5, 0.5], [7.5, 0.5], [7.5, 7.5], [0.5, 7.5]),
        ring([2.4, 2.6], [5.6, 2.4], [5.4, 5.6], [2.6, 5.4]),
      ]
      const [whole] = fillTriangles([{ rings }], GRID)

      expect(cutByTiles(rings, 2)).toEqual(trianglesOf(whole ?? new Float32Array()))
    })

    it('holds where an edge only grazes a cell of the next tile', () => {
      // The edge from (1.2, 3.9) to (6.8, 3.95) runs just above the tile line y = 4: the whole cut marks the cells
      // its walk boxes, and a tile must cut the same ones — not those of an edge clipped to its own box.
      const rings = [ring([1.2, 0.4], [6.8, 0.6], [6.8, 3.95], [1.2, 3.9])]
      const [whole] = fillTriangles([{ rings }], GRID)

      expect(cutByTiles(rings, 4)).toEqual(trianglesOf(whole ?? new Float32Array()))
    })

    it('gives the relief own planes to a tile wholly inside the polity', () => {
      const rings = [ring([0, 0], [8, 0], [8, 8], [0, 8])]
      const tiles = tileGrid(GRID, 2)
      const fill = fillTrianglesIn(prepareFill({ rings }, GRID), GRID, tileCells(tiles, 5))

      // Four cells, two planes each.
      expect(fill.length / 6).toBe(8)
      expect(area(fill)).toBeCloseTo(4, 6)
    })
  })

  describe('managed errors', () => {
    it('gives nothing for a tile the polity does not reach', () => {
      const rings = [ring([0.2, 0.2], [1.8, 0.2], [1.8, 1.8], [0.2, 1.8])]
      const tiles = tileGrid(GRID, 4)

      expect(fillTrianglesIn(prepareFill({ rings }, GRID), GRID, tileCells(tiles, 3))).toHaveLength(
        0
      )
    })

    it('gives nothing for a polity whose rings hold no surface', () => {
      const prepared = prepareFill({ rings: [ring([1, 1], [2, 2])] }, GRID)

      expect(fillTrianglesIn(prepared, GRID, { x0: 0, y0: 0, x1: 8, y1: 8 })).toHaveLength(0)
    })
  })

  describe('unmanaged errors', () => {
    // No asynchronous operation and no collaborator: what is unexpected is a block no tile grid would hand over.
    it('refuses a block of cells that leaves the grid', () => {
      const prepared = prepareFill({ rings: SLANTED }, GRID)

      expect(() => fillTrianglesIn(prepared, GRID, { x0: 4, y0: 0, x1: 12, y1: 4 })).toThrow(
        RangeError
      )
      expect(() => fillTrianglesIn(prepared, GRID, { x0: -1, y0: 0, x1: 4, y1: 4 })).toThrow(
        RangeError
      )
    })

    it('cuts, tile by tile, the whole cut of a polity that runs past the map', () => {
      // Its east side lies four cells past the grid's edge: the tiles stop at the edge, as the whole cut does.
      const rings = [ring([5.3, 1.2], [12, 1.6], [12, 6.4], [5.6, 6.7])]
      const [whole] = fillTriangles([{ rings }], GRID)

      expect(cutByTiles(rings, 3)).toEqual(trianglesOf(whole ?? new Float32Array()))
    })
  })

  describe('edge cases', () => {
    it('covers, with every tile, exactly the polity own area', () => {
      const tiles = tileGrid(GRID, 3)
      const prepared = prepareFill({ rings: SLANTED }, GRID)
      let sum = 0
      for (let tile = 0; tile < tileCount(tiles); tile++)
        sum += area(fillTrianglesIn(prepared, GRID, tileCells(tiles, tile)))

      expect(sum).toBeCloseTo(
        shoelace([
          [0.3, 0.2],
          [6.7, 1.1],
          [2.2, 5.9],
        ]),
        6
      )
    })

    it('gives nothing for an empty block of cells', () => {
      const prepared = prepareFill({ rings: SLANTED }, GRID)

      expect(fillTrianglesIn(prepared, GRID, { x0: 2, y0: 2, x1: 2, y1: 2 })).toHaveLength(0)
    })
  })
})

/**
 * A comb of teeth inside one cell: many edges, most of them crossing only a sliver of the cell.
 * @param teeth - how many teeth
 * @returns the ring, in cells, all of it inside cell (3, 3) but its base
 */
function comb(teeth: number): [number, number][] {
  const points: [number, number][] = [
    [3.05, 4.6],
    [3.05, 3.9],
  ]
  for (let k = 0; k < teeth; k++) {
    const x = 3.05 + (0.9 * k) / teeth
    const step = 0.9 / teeth
    points.push([x + step * 0.25, 3.1], [x + step * 0.5, 3.9], [x + step, 3.9])
  }
  points.push([3.95, 4.6])
  return points
}

/**
 * A small star inside one plane of cell (3, 3): short edges in every direction, whose lines all cross one another
 * inside the shape — a knot of points in a drawing.
 * @param tips - how many tips
 * @returns the ring, in cells
 */
function knot(tips: number): [number, number][] {
  return Array.from({ length: 2 * tips }, (_, k): [number, number] => {
    const angle = (Math.PI * k) / tips
    const radius = k % 2 === 0 ? 0.15 : 0.06
    return [3.3 + radius * Math.cos(angle), 3.3 + radius * Math.sin(angle)]
  })
}

/**
 * How many triangles a knot is cut into.
 * @param tips - the knot's tips
 * @returns the count
 */
function knotTriangles(tips: number): number {
  return (fillTriangles([{ rings: [ring(...knot(tips))] }], GRID)[0]?.length ?? 0) / 6
}

describe('fillTriangles in a crowded cell', () => {
  describe('happy path', () => {
    it('fills a shape of many edges in one cell with exactly its own area', () => {
      const points = comb(20)
      const [fill] = fillTriangles([{ rings: [ring(...points)] }], GRID)

      expect(area(fill ?? new Float32Array())).toBeCloseTo(shoelace(points), 6)
      expect(everyPieceOnOnePlane(fill ?? new Float32Array())).toBe(true)
    })
  })

  describe('variants', () => {
    it('cuts a piece only by the edges that run through it, so the triangles grow with the edges and not with their square', () => {
      // Cut along every edge's whole line, forty tips give several times the triangles of twenty.
      expect(knotTriangles(40)).toBeLessThan(knotTriangles(20) * 2.5)
    })

    it('fills a knot of short edges with exactly its own area', () => {
      const points = knot(40)
      const [fill] = fillTriangles([{ rings: [ring(...points)] }], GRID)

      expect(area(fill ?? new Float32Array())).toBeCloseTo(shoelace(points), 6)
    })

    it('leaves whole a plane an edge only points at', () => {
      // A sliver in the north-west plane of cell (1, 1): its long edges' lines cross the south-east plane, they do not.
      const points: [number, number][] = [
        [1.1, 1.1],
        [1.4, 1.15],
        [1.1, 1.2],
      ]
      const square: [number, number][] = [
        [1.6, 1.6],
        [1.9, 1.6],
        [1.9, 1.9],
        [1.6, 1.9],
      ]
      const [fill] = fillTriangles([{ rings: [ring(...points), ring(...square)] }], GRID)

      expect(area(fill ?? new Float32Array())).toBeCloseTo(shoelace(points) + shoelace(square), 6)
    })
  })

  describe('managed errors', () => {
    // L3: N/A — the cut refuses nothing; a ring of no surface is covered by the suite above.
    it('ignores an edge of no length among the others', () => {
      const points = comb(4)
      const doubled: [number, number][] = [
        ...points.slice(0, 3),
        points[2] ?? [0, 0],
        ...points.slice(3),
      ]
      const [fill] = fillTriangles([{ rings: [ring(...doubled)] }], GRID)

      expect(area(fill ?? new Float32Array())).toBeCloseTo(shoelace(points), 6)
    })
  })

  describe('unmanaged errors', () => {
    // L4: N/A — no asynchronous operation and no collaborator.
    it('keeps the even-odd rule where a ring crosses itself inside one cell', () => {
      // A bow tie crossing at (2.5, 2.3): its two lobes are filled, each a triangle of 0.08 square cells.
      const bow: [number, number][] = [
        [2.1, 2.1],
        [2.9, 2.5],
        [2.9, 2.1],
        [2.1, 2.5],
      ]
      const [fill] = fillTriangles([{ rings: [ring(...bow)] }], GRID)

      expect(area(fill ?? new Float32Array())).toBeCloseTo(0.16, 6)
    })
  })

  describe('edge cases', () => {
    it('does not cut a piece an edge only touches at a corner', () => {
      // A triangle whose tip touches the cell's diagonal at one point.
      const points: [number, number][] = [
        [5.1, 5.1],
        [5.5, 5.5],
        [5.1, 5.4],
      ]
      const [fill] = fillTriangles([{ rings: [ring(...points)] }], GRID)

      expect(area(fill ?? new Float32Array())).toBeCloseTo(shoelace(points), 6)
      expect(everyPieceOnOnePlane(fill ?? new Float32Array())).toBe(true)
    })
  })
})
