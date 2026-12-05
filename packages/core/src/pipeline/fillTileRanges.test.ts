import { describe, expect, it } from 'vitest'

import { tileGrid } from '../geo/tileGrid'

import { sortFillsByTile, tilesOnGround } from './fillTileRanges'

/** A plane 8 units wide and 4 deep over a grid of 8 × 4 cells: a cell is one unit, `x = ix − 4`, `z = iy − 2`. */
const PLANE = { worldWidth: 8, worldDepth: 4 }

/** Tiles of 4 cells: two of them, west (0) and east (1). */
const TILES = tileGrid({ segX: 8, segY: 4 }, 4)

/**
 * The first plane of a cell — the triangle `(ix, iy)`, `(ix, iy + 1)`, `(ix + 1, iy)` — at a height.
 * @param ix - the cell's column
 * @param iy - the cell's row
 * @param y - the height of its three vertices
 * @returns nine floats
 */
function cellTriangle(ix: number, iy: number, y = 0): number[] {
  return [ix - 4, y, iy - 2, ix - 4, y, iy - 1, ix - 3, y, iy - 2]
}

/**
 * Fills made of whole triangles, three vertices each, none shared.
 * @param triangles - nine floats a triangle
 * @returns the positions and the indices
 */
function fillsOf(...triangles: number[][]): { positions: Float32Array; indices: Uint32Array } {
  return {
    positions: Float32Array.from(triangles.flat()),
    indices: Uint32Array.from(triangles.flatMap((_, t) => [3 * t, 3 * t + 1, 3 * t + 2])),
  }
}

describe('sortFillsByTile', () => {
  describe('happy path', () => {
    it('makes one run of each tile, in the tiles order', () => {
      // East, west, east: sorted, the west triangle comes first.
      const fills = fillsOf(cellTriangle(6, 1), cellTriangle(1, 1), cellTriangle(5, 2))
      const { indices, ranges } = sortFillsByTile(fills, PLANE, TILES)

      expect(Array.from(indices)).toEqual([3, 4, 5, 0, 1, 2, 6, 7, 8])
      expect(ranges.map(({ tile, start, count }) => ({ tile, start, count }))).toEqual([
        { tile: 0, start: 0, count: 3 },
        { tile: 1, start: 3, count: 6 },
      ])
    })

    it('gives each tile the ball that holds its triangles', () => {
      const fills = fillsOf(cellTriangle(0, 0), cellTriangle(3, 3))
      const { ranges } = sortFillsByTile(fills, PLANE, TILES)
      const [x, y, z, radius] = ranges[0]?.sphere ?? [0, 0, 0, 0]

      // The west tile's box runs from (−4, 0, −2) to (0, 0, 2).
      expect([x, y, z]).toEqual([-2, 0, 0])
      expect(radius).toBeCloseTo(Math.hypot(4, 4) / 2, 6)
    })
  })

  describe('variants', () => {
    it('keeps, within a tile, the order the triangles came in', () => {
      const fills = fillsOf(cellTriangle(2, 0), cellTriangle(0, 3), cellTriangle(1, 1))
      const { indices } = sortFillsByTile(fills, PLANE, TILES)

      expect(Array.from(indices)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8])
    })

    it('leaves the vertices where they are, a vertex shared across two tiles included', () => {
      // Two triangles sharing the vertex on the tile line x = 0, one either side.
      const positions = Float32Array.from([
        ...[0, 0, -2],
        ...[-1, 0, -2],
        ...[-1, 0, -1],
        ...[1, 0, -2],
        ...[0, 0, -1],
      ])
      const indices = Uint32Array.from([1, 2, 0, 0, 4, 3])
      const sorted = sortFillsByTile({ positions, indices }, PLANE, TILES)

      expect(Array.from(sorted.indices)).toEqual([1, 2, 0, 0, 4, 3])
      expect(sorted.ranges.map(({ tile }) => tile)).toEqual([0, 1])
    })

    it('counts the heights in a tile ball', () => {
      const fills = fillsOf(cellTriangle(0, 0, 0), cellTriangle(1, 0, 3))
      const { ranges } = sortFillsByTile(fills, PLANE, TILES)

      expect(ranges[0]?.sphere[1]).toBe(1.5)
    })

    it('holds every triangle once, whatever the tiles size', () => {
      const fills = fillsOf(
        cellTriangle(7, 3),
        cellTriangle(0, 0),
        cellTriangle(4, 1),
        cellTriangle(3, 2)
      )
      for (const size of [1, 2, 3, 8]) {
        const { indices, ranges } = sortFillsByTile(
          fills,
          PLANE,
          tileGrid({ segX: 8, segY: 4 }, size)
        )

        expect(Array.from(indices).sort((a, b) => a - b)).toEqual([...Array(12).keys()])
        expect(ranges.reduce((sum, { count }) => sum + count, 0)).toBe(12)
      }
    })
  })

  describe('managed errors', () => {
    it('refuses a triangle lying off the map', () => {
      const fills = fillsOf(cellTriangle(9, 1))

      expect(() => sortFillsByTile(fills, PLANE, TILES)).toThrow(RangeError)
    })
  })

  describe('unmanaged errors', () => {
    // No asynchronous operation and no collaborator: what is unexpected is a buffer that does not hold what it says.
    it('refuses a triangle naming a vertex the positions lack', () => {
      const { positions } = fillsOf(cellTriangle(1, 1))

      expect(() =>
        sortFillsByTile({ positions, indices: Uint32Array.from([0, 1, 7]) }, PLANE, TILES)
      ).toThrow(RangeError)
    })

    it('refuses a position that is not a number', () => {
      const fills = fillsOf(cellTriangle(1, 1))
      fills.positions[0] = Number.NaN

      expect(() => sortFillsByTile(fills, PLANE, TILES)).toThrow(RangeError)
    })
  })

  describe('edge cases', () => {
    it('gives no run for fills holding no triangle', () => {
      const sorted = sortFillsByTile(
        { positions: new Float32Array(), indices: new Uint32Array() },
        PLANE,
        TILES
      )

      expect(sorted.ranges).toEqual([])
      expect(sorted.indices).toHaveLength(0)
    })

    it('gives no run to a tile holding nothing', () => {
      const { ranges } = sortFillsByTile(fillsOf(cellTriangle(6, 2)), PLANE, TILES)

      expect(ranges.map(({ tile }) => tile)).toEqual([1])
    })

    it('ignores indices left over past the last whole triangle', () => {
      const { positions } = fillsOf(cellTriangle(1, 1))
      const sorted = sortFillsByTile(
        { positions, indices: Uint32Array.from([0, 1, 2, 0]) },
        PLANE,
        TILES
      )

      expect(Array.from(sorted.indices)).toEqual([0, 1, 2])
    })
  })
})

// ATLAS-638: the tiles in frame, from the camera's footprint on the ground.
describe('tilesOnGround', () => {
  /** A plane of 20 by 10 world units over 8 × 4 cells, in tiles of two cells: four tiles across, two down. */
  const GROUND = { worldWidth: 20, worldDepth: 10 }
  const GROUND_TILES = tileGrid({ segX: 8, segY: 4 }, 2)

  describe('happy path', () => {
    it('gives the tiles under a rectangle of the ground, row by row', () => {
      // West half of the plane, its whole depth: columns 0 and 1 of both rows.
      expect(
        tilesOnGround({ minX: -10, maxX: -0.1, minZ: -5, maxZ: 5 }, GROUND, GROUND_TILES)
      ).toEqual([0, 1, 4, 5])
    })
  })

  describe('variants', () => {
    it('gives the one tile a small rectangle stands in', () => {
      // 7.5 east of the middle, 2.5 south: the last column, the bottom row.
      expect(tilesOnGround({ minX: 7, maxX: 8, minZ: 2, maxZ: 3 }, GROUND, GROUND_TILES)).toEqual([
        7,
      ])
    })

    it('sorts a point of the plane into the very tile its triangle is sorted into', () => {
      // A triangle around (6, 0, −3) — the same reading of the plane, here and in `sortFillsByTile`.
      const positions = new Float32Array([5.9, 0, -3.1, 6.1, 0, -3.1, 6, 0, -2.9])
      const { ranges } = sortFillsByTile(
        { positions, indices: new Uint32Array([0, 1, 2]) },
        GROUND,
        GROUND_TILES
      )
      expect(
        tilesOnGround({ minX: 5.9, maxX: 6.1, minZ: -3.1, maxZ: -2.9 }, GROUND, GROUND_TILES)
      ).toEqual(ranges.map(({ tile }) => tile))
    })
  })

  describe('edge cases', () => {
    it('keeps the part of a rectangle that is on the map, and gives none for one wholly off it', () => {
      expect([
        tilesOnGround({ minX: -50, maxX: -3, minZ: -50, maxZ: -3 }, GROUND, GROUND_TILES),
        tilesOnGround({ minX: 11, maxX: 30, minZ: -5, maxZ: 5 }, GROUND, GROUND_TILES),
      ]).toEqual([[0, 1], []])
    })

    it('gives every tile for a footprint wider than the map', () => {
      expect(
        tilesOnGround({ minX: -99, maxX: 99, minZ: -99, maxZ: 99 }, GROUND, GROUND_TILES)
      ).toEqual([0, 1, 2, 3, 4, 5, 6, 7])
    })
  })

  // L3, L4: N/A — nothing is handled: a rectangle off the map touches no tile, which is the answer.
})
