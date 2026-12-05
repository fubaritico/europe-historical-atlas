import { describe, expect, it, vi } from 'vitest'

import { BAND_REACH_KM } from '../data/vassalBand'
import { signedDistanceField } from '../geo/signedDistance'
import { tileCells, tileCount, tileGrid } from '../geo/tileGrid'

import { fillTriangles } from './fillTriangles'
import { indexFill } from './indexFill'
import { cutYearFills, measureVassalBands, prepareYearFills, vassalBandCut } from './vassalBands'

import type { IndexedFill } from './indexFill'
import type { YearPolity } from '../data/yearFormat'

// The real distance, counted: how many are made is part of what a year's tiles promise (review QUAL-001).
vi.mock('../geo/signedDistance', async (importActual) => {
  const actual = await importActual<typeof import('../geo/signedDistance')>()
  return { ...actual, signedDistanceField: vi.fn(actual.signedDistanceField) }
})

const BOUNDS = { west: 0, south: 40, east: 10, north: 50 }
const BAND = { bounds: BOUNDS, reachKm: 20 }
const GRID = { segX: 16, segY: 16 }

/**
 * A square of the grid.
 * @param u0 - its western edge
 * @param v0 - its northern edge
 * @param side - its side
 * @returns its ring
 */
function square(u0: number, v0: number, side: number): { u: number; v: number }[] {
  return [
    { u: u0, v: v0 },
    { u: u0 + side, v: v0 },
    { u: u0 + side, v: v0 + side },
    { u: u0, v: v0 + side },
  ]
}

/**
 * The index of a fill's vertex on `u`, near `v`.
 * @param fill - the fill
 * @param u - the vertex's `u`, to a millionth
 * @param v - its `v`, to a twentieth
 * @returns the first such vertex's index
 * @throws when the fill has none — the test's geometry is broken
 */
function vertexNear(fill: IndexedFill | undefined, u: number, v: number): number {
  const count = (fill?.vertices.length ?? 0) / 2
  for (let k = 0; k < count; k++) {
    if (
      Math.abs((fill?.vertices[2 * k] ?? 0) - u) < 1e-6 &&
      Math.abs((fill?.vertices[2 * k + 1] ?? 0) - v) < 0.05
    )
      return k
  }
  throw new Error('test: no vertex on the shared limit')
}

const SOVEREIGN = { rings: [square(0.1, 0.1, 0.4)] }
const VASSAL = { rings: [square(0.5, 0.1, 0.4)], banded: true }

const REGISTRY: Pick<YearPolity, 'id' | 'suzerain' | 'rank'>[] = [
  { id: 'crown', suzerain: null, rank: 'kingdom' },
  { id: 'duchy', suzerain: 'crown', rank: 'duchy' },
  { id: 'people', suzerain: 'crown', rank: 'tribe' },
  { id: 'county', suzerain: 'duchy', rank: 'county' },
]

describe('vassalBands', () => {
  // The dev, 2026-11-09: from afar France is one block — its vassals measured with it against the realm's frontier.
  // ATLAS-603: at each display level, the regions wearing one colour are measured against their union.
  describe('a group of several regions', () => {
    it('measures the king and his vassal at level 0 against their union: their shared limit is deep inside it', () => {
      // The two squares share the limit u = 0.5; a vertex on it lies on each one's own outline, deep in the realm's.
      const king = { ...SOVEREIGN, banded: true, groups: ['crown', 'crown'] }
      const duchy = { ...VASSAL, groups: ['crown', 'duchy'] }
      const [, vassal] = cutYearFills([king, duchy], GRID, BAND)
      const k = vertexNear(vassal, 0.5, 0.3)
      expect([
        (vassal?.levelKm?.[0]?.[k] ?? 0) < -10,
        Math.abs(vassal?.levelKm?.[1]?.[k] ?? 99) < 1,
      ]).toEqual([true, true])
    })

    it('measures a polity alone in its group against its own outline at every level', () => {
      const [alone] = cutYearFills([{ ...SOVEREIGN, banded: true, groups: ['crown'] }], GRID, BAND)
      const distance = signedDistanceField(SOVEREIGN.rings, BOUNDS, BAND.reachKm)
      const own = alone?.levelKm?.[0]
      expect([alone?.levelKm?.length, own?.[0]]).toEqual([
        1,
        Math.fround(distance(alone?.vertices[0] ?? Number.NaN, alone?.vertices[1] ?? Number.NaN)),
      ])
    })

    // Germany in 1200: two duchies of one kingdom, the kingdom under an empire. At level 1 they wear the kingdom's colour.
    it('measures two duchies sharing their level-1 group against their union there, and against their own outline at level 2', () => {
      const empire = {
        rings: [square(0.1, 0.55, 0.3)],
        banded: true,
        groups: ['empire', 'empire', 'empire'],
      }
      const west = {
        rings: [square(0.1, 0.1, 0.4)],
        banded: true,
        groups: ['empire', 'kingdom', 'west'],
      }
      const east = {
        rings: [square(0.5, 0.1, 0.4)],
        banded: true,
        groups: ['empire', 'kingdom', 'east'],
      }
      const [, duchy] = cutYearFills([empire, west, east], GRID, BAND)
      const k = vertexNear(duchy, 0.5, 0.3)
      expect([
        (duchy?.levelKm?.[1]?.[k] ?? 0) < -10,
        Math.abs(duchy?.levelKm?.[2]?.[k] ?? 99) < 1,
      ]).toEqual([true, true])
    })

    // The vertices are what costs (1200: 6.7 s when each level was measured): a field met at every level is measured once.
    it('gives a region whose groups name itself at every level the same Float32Array at each level', () => {
      const region = { ...SOVEREIGN, banded: true, groups: ['crown', 'crown', 'crown'] }
      const other = { ...VASSAL, groups: ['duchy', 'duchy', 'duchy'] }
      const [crown] = cutYearFills([region, other], GRID, BAND)
      const levels = crown?.levelKm ?? []
      expect([levels.length, levels[1] === levels[0], levels[2] === levels[0]]).toEqual([
        3,
        true,
        true,
      ])
    })
  })

  describe('happy path', () => {
    it('measures each of a vassal’s vertices against its own outline, as the signed distance does', () => {
      const [, vassal] = cutYearFills([SOVEREIGN, VASSAL], GRID, BAND)
      const distance = signedDistanceField(VASSAL.rings, BOUNDS, BAND.reachKm)
      const bandKm = vassal?.levelKm?.[0]
      expect(bandKm?.length).toBe((vassal?.vertices.length ?? 0) / 2)
      bandKm?.forEach((km, vertex) => {
        const u = vassal?.vertices[2 * vertex] ?? Number.NaN
        const v = vassal?.vertices[2 * vertex + 1] ?? Number.NaN
        expect(km).toBeCloseTo(distance(u, v), 3)
      })
    })
  })

  describe('variants', () => {
    // Mutation: a cut that bands every region whose polity has a suzerain bands the tribe too, which keeps its own band.
    // The dev's trial, 2026-11-09: the sovereigns banded too.
    it('bands the sovereign and the vassal, never the tribe or a region of no polity', () => {
      const rings = SOVEREIGN.rings
      const cut = vassalBandCut(
        [
          { rings, polityId: 'crown' },
          { rings, polityId: 'duchy' },
          { rings, polityId: 'people' },
          { rings },
        ],
        REGISTRY,
        BOUNDS
      )
      expect(cut.regions).toEqual([
        { rings, banded: true, groups: ['crown', 'crown', 'crown'] },
        { rings, banded: true, groups: ['crown', 'duchy', 'duchy'] },
        { rings },
        { rings },
      ])
    })

    it('gives a sovereign its own id at every level, and a sub-vassal its root, its suzerain and itself', () => {
      const rings = SOVEREIGN.rings
      const cut = vassalBandCut(
        [
          { rings, polityId: 'crown' },
          { rings, polityId: 'county' },
        ],
        REGISTRY,
        BOUNDS
      )
      expect(cut.regions.map(({ groups }) => groups)).toEqual([
        ['crown', 'crown', 'crown'],
        ['crown', 'duchy', 'county'],
      ])
    })

    it('measures the band in the year’s frame, as deep as the widest band’s reach', () => {
      const { band } = vassalBandCut([], REGISTRY, BOUNDS)
      expect(band).toEqual({ bounds: BOUNDS, reachKm: BAND_REACH_KM })
    })

    // The cut measures what it is told to: the choice of who is banded is `vassalBandCut`'s (above).
    it('leaves a region not flagged banded as it came, unmeasured', () => {
      const [sovereign] = cutYearFills([SOVEREIGN, VASSAL], GRID, BAND)
      expect(sovereign?.levelKm).toBeUndefined()
    })

    it('measures nobody without a band, and cuts the same triangles', () => {
      const cut = cutYearFills([SOVEREIGN, VASSAL], GRID, null)
      expect(cut.every((fill) => fill.levelKm === undefined)).toBe(true)
      expect(cut).toEqual(fillTriangles([SOVEREIGN, VASSAL], GRID).map((fill) => indexFill(fill)))
    })

    it('reaches no deeper than the reach, and no point of the vassal lies outside it', () => {
      const [, vassal] = cutYearFills([SOVEREIGN, VASSAL], GRID, BAND)
      const own = vassal?.levelKm?.[0] ?? new Float32Array(0)
      for (const km of own) {
        expect(km).toBeGreaterThanOrEqual(-BAND.reachKm)
        expect(km).toBeLessThan(1e-3)
      }
      // The square is ~300 km across: its heart lies deeper than the reach.
      expect(Math.min(...own)).toBe(-BAND.reachKm)
    })
  })

  describe('managed errors', () => {
    it('refuses fills and regions that do not pair up — the cut’s contract broken', () => {
      const fills = cutYearFills([SOVEREIGN], GRID, null)
      expect(() => measureVassalBands(fills, [SOVEREIGN, VASSAL], BAND)).toThrow(
        /1 fills for 2 regions/
      )
    })
  })

  describe('unmanaged errors', () => {
    it('throws on a reach that is not a positive number, as the signed distance refuses it', () => {
      expect(() => cutYearFills([VASSAL], GRID, { bounds: BOUNDS, reachKm: 0 })).toThrow(/reach/)
    })
  })

  describe('edge cases', () => {
    it('gives a vassal with no triangle an empty measure', () => {
      const tiny = { rings: [square(0.5, 0.5, 1e-6)], banded: true }
      const [fill] = cutYearFills([tiny], GRID, BAND)
      expect(fill?.vertices).toHaveLength(0)
      expect(fill?.levelKm).toEqual([new Float32Array(0)])
    })
  })
})

/**
 * A cut's triangles as sorted texts — each corner's `u, v` and its distance at every level — to compare two cuts
 * whatever the order of their triangles and the numbering of their vertices.
 * @param fill - a region's fill
 * @returns one text a triangle
 */
function cornersOf(fill: IndexedFill | undefined): string[] {
  if (fill === undefined) return []
  const out: string[] = []
  for (let t = 0; t < fill.indices.length; t += 3) {
    const corners = [0, 1, 2].map((corner) => {
      const vertex = fill.indices[t + corner] ?? -1
      const km = (fill.levelKm ?? []).map((level) => (level[vertex] ?? Number.NaN).toFixed(4))
      return [fill.vertices[2 * vertex], fill.vertices[2 * vertex + 1], ...km].join(' ')
    })
    out.push(corners.join(' | '))
  }
  return out.sort()
}

/**
 * A year cut tile by tile, each region's triangles of every tile put together.
 * @param regions - the regions
 * @param size - cells along a tile's side
 * @param band - the band to measure with, or `null`
 * @returns one list of triangles a region
 */
function cutByTiles(
  regions: Parameters<typeof prepareYearFills>[0],
  size: number,
  band: Parameters<typeof prepareYearFills>[2]
): string[][] {
  const tiles = tileGrid(GRID, size)
  const year = prepareYearFills(regions, GRID, band)
  const all: string[][] = regions.map(() => [])
  for (let tile = 0; tile < tileCount(tiles); tile++)
    year
      .cutTile(tileCells(tiles, tile))
      .forEach((fill, index) => all[index]?.push(...cornersOf(fill)))
  return all.map((triangles) => triangles.sort())
}

/**
 * The distances of a fill's vertices standing on one line of the grid, by where they stand along it.
 * @param fill - a region's fill
 * @param v - the line
 * @returns each vertex's distances at every level, by its `u`
 */
function distancesOnRow(fill: IndexedFill | undefined, v: number): Map<string, string> {
  const found = new Map<string, string>()
  const count = (fill?.vertices.length ?? 0) / 2
  for (let vertex = 0; vertex < count; vertex++) {
    if (fill?.vertices[2 * vertex + 1] !== v) continue
    const km = (fill.levelKm ?? []).map((level) => level[vertex]).join(' ')
    found.set(String(fill.vertices[2 * vertex]), km)
  }
  return found
}

// ATLAS-638: a year cut tile by tile is the year cut whole — the shapes and the bands.
describe('prepareYearFills', () => {
  /** A realm of two: a suzerain and its vassal side by side, wearing one colour from afar. */
  const REALM = vassalBandCut(
    [
      { rings: [square(0.1, 0.1, 0.4)], polityId: 'lord' },
      { rings: [square(0.5, 0.1, 0.4)], polityId: 'vassal' },
    ],
    [
      { id: 'lord', rank: 'kingdom' },
      { id: 'vassal', rank: 'duchy', suzerain: 'lord' },
    ] as Pick<YearPolity, 'id' | 'suzerain' | 'rank'>[],
    BOUNDS
  )

  describe('happy path', () => {
    it('cuts, tile by tile, the whole cut’s triangles with the whole cut’s distances', () => {
      const whole = cutYearFills(REALM.regions, GRID, REALM.band)

      expect(cutByTiles(REALM.regions, 4, REALM.band)).toEqual(whole.map((fill) => cornersOf(fill)))
    })

    it('gives one fill a region, in the regions’ order, an empty one where a region holds nothing', () => {
      const tiles = tileGrid(GRID, 8)
      const fills = prepareYearFills(REALM.regions, GRID, REALM.band).cutTile(tileCells(tiles, 0))

      // The north-west tile holds the lord (u 0.1–0.5) and none of the vassal (u 0.5–0.9).
      expect(fills).toHaveLength(2)
      expect(fills[0]?.indices.length).toBeGreaterThan(0)
      expect(fills[1]?.indices).toHaveLength(0)
    })
  })

  describe('variants', () => {
    it.each([1, 3, 8, 16])('holds for tiles of %i cells', (size) => {
      const whole = cutYearFills(REALM.regions, GRID, REALM.band)

      expect(cutByTiles(REALM.regions, size, REALM.band)).toEqual(
        whole.map((fill) => cornersOf(fill))
      )
    })

    it('measures a vertex on a tile line the same from both sides — no seam in the band', () => {
      // The vassal (u 0.5–0.9, v 0.1–0.5) crosses the tile line v = 0.25 of tiles of 4 cells: tiles 2 and 6.
      const tiles = tileGrid(GRID, 4)
      const year = prepareYearFills(REALM.regions, GRID, REALM.band)
      const north = distancesOnRow(year.cutTile(tileCells(tiles, 2))[1], 0.25)
      const south = distancesOnRow(year.cutTile(tileCells(tiles, 6))[1], 0.25)

      expect(north.size).toBeGreaterThan(0)
      expect(south).toEqual(north)
    })

    it('measures nothing when the year is prepared with no band', () => {
      const tiles = tileGrid(GRID, 8)
      const fills = prepareYearFills(REALM.regions, GRID, null).cutTile(tileCells(tiles, 0))

      expect(fills.every((fill) => fill.levelKm === undefined)).toBe(true)
    })

    it('leaves a region that wears no band unmeasured among measured ones', () => {
      const regions = [{ rings: [square(0.1, 0.1, 0.4)] }, ...REALM.regions.slice(1)]
      const tiles = tileGrid(GRID, 16)
      const fills = prepareYearFills(regions, GRID, REALM.band).cutTile(tileCells(tiles, 0))

      expect(fills[0]?.levelKm).toBeUndefined()
      expect(fills[1]?.levelKm).toBeDefined()
    })
  })

  describe('managed errors', () => {
    it('refuses a block of cells that leaves the grid', () => {
      const year = prepareYearFills(REALM.regions, GRID, REALM.band)

      expect(() => year.cutTile({ x0: 8, y0: 8, x1: 24, y1: 16 })).toThrow(RangeError)
    })
  })

  describe('unmanaged errors', () => {
    // L4: N/A — no asynchronous operation; a broken outline is the cut's own to refuse (`fillTriangles`).
    it('gives empty fills, each with its levels, for a tile no region reaches', () => {
      const tiles = tileGrid(GRID, 4)
      // The south-east corner: rows and columns 12 to 16, past both squares (they end at 0.5 and 0.9 of 16 = 8 and 14.4).
      const fills = prepareYearFills(REALM.regions, GRID, REALM.band).cutTile(tileCells(tiles, 15))

      expect(fills.map((fill) => fill.indices.length)).toEqual([0, 0])
      expect(fills.map((fill) => fill.levelKm?.every((level) => level.length === 0))).toEqual([
        true,
        true,
      ])
    })
  })

  describe('edge cases', () => {
    it('gives nothing for a year of no region', () => {
      expect(
        prepareYearFills([], GRID, REALM.band).cutTile({ x0: 0, y0: 0, x1: 16, y1: 16 })
      ).toEqual([])
    })

    it('cuts a tile twice to the same fills', () => {
      const tiles = tileGrid(GRID, 8)
      const year = prepareYearFills(REALM.regions, GRID, REALM.band)

      expect(year.cutTile(tileCells(tiles, 1)).map((fill) => cornersOf(fill))).toEqual(
        year.cutTile(tileCells(tiles, 1)).map((fill) => cornersOf(fill))
      )
    })

    // Review QUAL-001: a distance costs seconds on a real year — made again at each tile, the tiles would be right and
    // each as slow as the whole year.
    it('makes the year’s distances once, however many tiles are cut', () => {
      const tiles = tileGrid(GRID, 4)
      const made = vi.mocked(signedDistanceField)
      const year = prepareYearFills(REALM.regions, GRID, REALM.band)
      for (let tile = 0; tile < tileCount(tiles); tile++) year.cutTile(tileCells(tiles, tile))
      const afterEveryTile = made.mock.calls.length
      made.mockClear()
      for (let tile = 0; tile < tileCount(tiles); tile++) year.cutTile(tileCells(tiles, tile))

      expect(afterEveryTile).toBeGreaterThan(0)
      expect(made).not.toHaveBeenCalled()
    })
  })
})
