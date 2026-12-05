import { describe, expect, it } from 'vitest'

import { tileCount, tileGrid } from '../geo/tileGrid'

import { BAND_STEPS_PER_KM } from './bakedBands'
import { bakeYearTileBands, readBakedTileBands } from './bakedTileBands'
import { cutFillTiles } from './fillTileCut'
import { cutYearFills, prepareYearFills } from './vassalBands'

import type { BakedBands } from './bakedBands'
import type { IndexedFill } from './indexFill'
import type { FillBand, FillRegion } from './vassalBands'

// ATLAS-638: a year's fills cut for the tiles asked — those in frame first, the others after.

/** A frame of ten degrees, the reach of the atlas's cut. */
const BAND: FillBand = { bounds: { west: 0, east: 10, south: 40, north: 50 }, reachKm: 40 }

/** The grid the fills are cut on. */
const GRID = { segX: 40, segY: 40 }

/** Cells along a tile's side: three tiles a side, the last one narrower (16, 16, 8) — nine tiles, 0 to 8. */
const TILE = 16

/** The tiles of the grid. */
const TILES = tileGrid(GRID, TILE)

/** Every tile of the grid. */
const ALL = Array.from({ length: tileCount(TILES) }, (_, tile) => tile)

/**
 * A square, in `(u, v)`.
 * @param u0 - west
 * @param v0 - north
 * @param side - its side
 * @returns its one ring
 */
function square(u0: number, v0: number, side: number): FillRegion['rings'] {
  return [
    [
      { u: u0, v: v0 },
      { u: u0 + side, v: v0 },
      { u: u0 + side, v: v0 + side },
      { u: u0, v: v0 + side },
    ],
  ]
}

/**
 * A sovereign and its vassal side by side across the tiles of the north-west, a lone sovereign across two tiles of
 * the west, and a tribe, unbanded, across four tiles of the south-east. The north-east tile (2) holds nothing.
 */
const REGIONS: FillRegion[] = [
  { rings: square(0.1, 0.1, 0.3), banded: true, groups: ['king', 'king'] },
  { rings: square(0.4, 0.1, 0.3), banded: true, groups: ['king', 'vassal'] },
  { rings: square(0.1, 0.6, 0.3), banded: true, groups: ['alone', 'alone'] },
  { rings: square(0.6, 0.6, 0.3) },
]

/** The lone sovereign with a corner moved by a fifth of a cell: its cut is no longer the build's. */
const MOVED: FillRegion[] = REGIONS.map((region, index) =>
  index === 2
    ? { ...region, rings: [[{ u: 0.105, v: 0.6 }, ...(region.rings[0] ?? []).slice(1)]] }
    : region
)

/**
 * The build's distances for some tiles, written then read as the page reads them.
 * @param tiles - the tiles
 * @returns each tile's block, in their order
 */
function bakedFor(tiles: readonly number[]): (BakedBands | null)[] {
  const bytes = bakeYearTileBands(prepareYearFills(REGIONS, GRID, BAND), TILE)
  const file = readBakedTileBands(bytes.slice().buffer, 'bands.tiles.bin')
  return tiles.map((tile) => file.tile(tile))
}

/**
 * A fill's triangles, each said by its three corners and their distances at every level — in an order of their own, so
 * two cuts of the same ground compare whatever the order they came in.
 * @param fill - the fill
 * @returns one line a triangle, sorted
 */
function trianglesOf(fill: IndexedFill | undefined): string[] {
  if (fill === undefined) return []
  const corner = (index: number): string => {
    const u = fill.vertices[2 * index] ?? Number.NaN
    const v = fill.vertices[2 * index + 1] ?? Number.NaN
    const km = (fill.levelKm ?? []).map((level) => (level[index] ?? Number.NaN).toFixed(2))
    return `${u.toFixed(5)},${v.toFixed(5)}@${km.join('/')}`
  }
  const lines: string[] = []
  for (let t = 0; t < fill.indices.length; t += 3) {
    lines.push(
      [0, 1, 2]
        .map((c) => corner(fill.indices[t + c] ?? -1))
        .sort()
        .join(' ')
    )
  }
  return lines.sort()
}

/**
 * Whether every distance of a fill is a whole number of the file's steps — laid from the file, not measured.
 * @param fill - the fill
 * @returns `true` when it reads as filed
 */
function readsAsFiled(fill: IndexedFill | undefined): boolean {
  return (fill?.levelKm ?? []).every((level) =>
    [...level].every(
      (km) => Math.abs(km * BAND_STEPS_PER_KM - Math.round(km * BAND_STEPS_PER_KM)) < 1e-4
    )
  )
}

const count = (fills: IndexedFill[]): number =>
  fills.reduce((sum, fill) => sum + fill.indices.length, 0)

describe('cutFillTiles', () => {
  describe('happy path', () => {
    it('cuts every tile into the whole year’s triangles, each vertex with the whole cut’s distances', () => {
      const whole = cutYearFills(REGIONS, GRID, BAND)
      const { fills } = cutFillTiles(REGIONS, GRID, BAND, { grid: TILES, tiles: ALL })
      expect(fills.map(trianglesOf)).toEqual(whole.map(trianglesOf))
    })
  })

  describe('variants', () => {
    it('cuts only the tiles asked: two halves of the tiles are the whole, and neither is', () => {
      const whole = cutYearFills(REGIONS, GRID, BAND)
      const first = cutFillTiles(REGIONS, GRID, BAND, { grid: TILES, tiles: [0, 1, 3] }).fills
      const rest = cutFillTiles(REGIONS, GRID, BAND, {
        grid: TILES,
        tiles: [2, 4, 5, 6, 7, 8],
      }).fills
      expect(count(first)).toBeGreaterThan(0)
      expect(count(rest)).toBeGreaterThan(0)
      expect(
        REGIONS.map((_, region) =>
          [...trianglesOf(first[region]), ...trianglesOf(rest[region])].sort()
        )
      ).toEqual(whole.map(trianglesOf))
    })

    it('lays the build’s distances tile by tile, measuring nothing', () => {
      const tiles = [3, 0, 4]
      const cut = cutFillTiles(REGIONS, GRID, BAND, { grid: TILES, tiles, baked: bakedFor(tiles) })
      const measured = cutFillTiles(REGIONS, GRID, BAND, { grid: TILES, tiles })
      // Filed distances are whole steps; measured ones are not — and each stands within half a step of its measure.
      expect([
        cut.measuredDespiteBuild,
        cut.fills.every(readsAsFiled),
        measured.fills.every(readsAsFiled),
      ]).toEqual([0, true, false])
      cut.fills.forEach((fill, region) => {
        fill.levelKm?.forEach((level, at) => {
          level.forEach((km, i) => {
            const exact = measured.fills[region]?.levelKm?.[at]?.[i] ?? Number.NaN
            expect(Math.abs(km - exact)).toBeLessThanOrEqual(0.5 / BAND_STEPS_PER_KM + 1e-6)
          })
        })
      })
    })

    it('leaves a region that wears no band unmeasured in every tile', () => {
      const { fills } = cutFillTiles(REGIONS, GRID, BAND, { grid: TILES, tiles: ALL })
      expect(fills.map((fill) => fill.levelKm === undefined)).toEqual([false, false, false, true])
    })
  })

  describe('managed errors', () => {
    it('measures here, for its tiles alone, a polity whose cut is no longer the build’s — and counts it', () => {
      // Tile 0 holds the king, untouched; tiles 3 and 6 the lone sovereign, moved.
      const tiles = [0, 3, 6]
      const cut = cutFillTiles(MOVED, GRID, BAND, { grid: TILES, tiles, baked: bakedFor(tiles) })
      const exact = cutFillTiles(MOVED, GRID, BAND, { grid: TILES, tiles })
      expect(cut.measuredDespiteBuild).toBeGreaterThan(0)
      // The moved polity reads as measured, to the last digit; the king, whose cut is the build's, as filed.
      expect(trianglesOf(cut.fills[2])).toEqual(trianglesOf(exact.fills[2]))
      expect([
        (cut.fills[0]?.indices.length ?? 0) > 0,
        readsAsFiled(cut.fills[0]),
        readsAsFiled(exact.fills[0]),
      ]).toEqual([true, true, false])
    })

    it('refuses no tile at all: the caller asks nothing instead', () => {
      expect(() => cutFillTiles(REGIONS, GRID, BAND, { grid: TILES, tiles: [] })).toThrow(
        RangeError
      )
    })

    it('refuses the build’s distances when they are not one block per tile asked', () => {
      expect(() =>
        cutFillTiles(REGIONS, GRID, BAND, { grid: TILES, tiles: [0, 1], baked: bakedFor([0]) })
      ).toThrow("1 blocks of the build's distances for 2 tiles asked")
    })

    it('refuses a tile asked twice: its triangles would be laid twice', () => {
      expect(() => cutFillTiles(REGIONS, GRID, BAND, { grid: TILES, tiles: [0, 3, 0] })).toThrow(
        'a tile is asked twice among 0, 3, 0'
      )
    })
  })

  describe('unmanaged errors', () => {
    it('refuses a tile that is not one of the grid’s', () => {
      expect(() => cutFillTiles(REGIONS, GRID, BAND, { grid: TILES, tiles: [9] })).toThrow(
        RangeError
      )
    })

    it('refuses a block of the build’s written for another count of polities', () => {
      const tiles = [0]
      expect(() =>
        cutFillTiles(REGIONS.slice(0, 2), GRID, BAND, {
          grid: TILES,
          tiles,
          baked: bakedFor(tiles),
        })
      ).toThrow(/written for 4 polities, 2 cut/)
    })
  })

  describe('edge cases', () => {
    it('gives an empty fill per region for a tile that holds nothing, a banded one measured on no vertex', () => {
      const { fills } = cutFillTiles(REGIONS, GRID, BAND, { grid: TILES, tiles: [2] })
      expect(fills.map((fill) => [fill.vertices.length, fill.indices.length])).toEqual(
        REGIONS.map(() => [0, 0])
      )
      expect(fills[0]?.levelKm?.map((level) => level.length)).toEqual([0, 0])
    })

    it('cuts with no band at all, nothing measured', () => {
      const { fills, measuredDespiteBuild } = cutFillTiles(REGIONS, GRID, null, {
        grid: TILES,
        tiles: ALL,
      })
      expect([fills.every((fill) => fill.levelKm === undefined), measuredDespiteBuild]).toEqual([
        true,
        0,
      ])
    })
  })

  // Two guards of `fillTileCut` have no test, by what they are: a region left out of a tile's cut, and a region
  // measured on other levels from one tile to the next. `prepareYearFills` gives neither, and nothing public can
  // forge them — they stand so that a change of the cut fails there, said, rather than in the laying.
})
