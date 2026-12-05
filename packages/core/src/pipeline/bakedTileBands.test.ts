import { describe, expect, it } from 'vitest'

import { tileCells, tileCount, tileGrid } from '../geo/tileGrid'

import { BAND_STEPS_PER_KM } from './bakedBands'
import {
  BAKED_TILE_BANDS_VERSION,
  bakeYearTileBands,
  bakedTileBandsPath,
  encodeBakedTileBands,
  readBakedTileBands,
} from './bakedTileBands'
import { prepareYearFills } from './vassalBands'

import type { BakedTileBands } from './bakedTileBands'
import type { IndexedFill } from './indexFill'
import type { FillBand, FillRegion } from './vassalBands'

// ATLAS-638: the bands' distances measured by the build and filed by tile, so a tile is laid without measuring.

/** A frame of ten degrees, the reach of the atlas's cut. */
const BAND: FillBand = { bounds: { west: 0, east: 10, south: 40, north: 50 }, reachKm: 40 }

/** The grid the fills are cut on. */
const GRID = { segX: 40, segY: 40 }

/** Cells along a tile's side: three tiles a side, the last one narrower (16, 16, 8). */
const TILE = 16

/** The tiles of the grid. */
const TILES = tileGrid(GRID, TILE)

/** Half a step of the file, km: how far a filed distance may stand from the measured one. */
const HALF_STEP = 0.5 / BAND_STEPS_PER_KM + 1e-6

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
 * A sovereign and its vassal side by side in the north-west tiles, a lone sovereign across two tiles of the west, and a
 * tribe, unbanded, across four tiles of the south-east. The north-east tile (2) holds nothing.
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
 * The year's file as the build writes it, read back as the page reads it.
 * @param regions - the year's regions
 * @returns the distances, by tile
 */
function bakedThenRead(regions: FillRegion[] = REGIONS): BakedTileBands {
  const bytes = bakeYearTileBands(prepareYearFills(regions, GRID, BAND), TILE)
  return readBakedTileBands(bytes.slice().buffer, 'bands.tiles.bin')
}

/**
 * The largest gap between two cuts' distances over every banded vertex and every level.
 * @param a - one cut
 * @param b - the other
 * @returns the gap, km — `NaN` when a fill is measured in one and not in the other
 */
function widestGap(a: IndexedFill[], b: IndexedFill[]): number {
  let gap = 0
  a.forEach((fill, index) => {
    const other = b[index]
    if ((fill.levelKm === undefined) !== (other?.levelKm === undefined)) gap = Number.NaN
    fill.levelKm?.forEach((own, level) => {
      const theirs = other?.levelKm?.[level]
      own.forEach((km, i) => (gap = Math.max(gap, Math.abs(km - (theirs?.[i] ?? Number.NaN)))))
    })
  })
  return gap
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

/**
 * What reading some bytes says.
 * @param bytes - the bytes
 * @returns `read`, or the refusal without the file's name
 */
function refusal(bytes: Uint8Array): string {
  try {
    readBakedTileBands(bytes.slice().buffer, 'f')
    return 'read'
  } catch (error: unknown) {
    return (error as Error).message.replace(/^f is not a year's distances filed by tile: /, '')
  }
}

describe('the bands baked at the build, filed by tile', () => {
  describe('happy path', () => {
    it('lays every tile within half a step of what the cut measures there, nothing measured again', () => {
      const baked = bakedThenRead()
      const year = prepareYearFills(REGIONS, GRID, BAND)
      const gaps = Array.from({ length: tileCount(TILES) }, (_, tile) => {
        const cells = tileCells(TILES, tile)
        return widestGap(year.cutTile(cells), year.cutTile(cells, baked.tile(tile))) <= HALF_STEP
      })
      expect([gaps, year.measuredDespiteBuild()]).toEqual([Array(9).fill(true), 0])
    })

    it('lays a tile from the file, not from a measure', () => {
      const baked = bakedThenRead()
      const laid = prepareYearFills(REGIONS, GRID, BAND).cutTile(tileCells(TILES, 0), baked.tile(0))
      expect([laid[0]?.levelKm?.length, readsAsFiled(laid[0])]).toEqual([2, true])
    })

    it('reads back the grid and the tile size the build filed', () => {
      const baked = bakedThenRead()
      expect([baked.grid, baked.tileCells]).toEqual([GRID, TILE])
    })
  })

  describe('variants', () => {
    it('writes the file where the page fetches it, whatever the trailing slash', () => {
      expect([bakedTileBandsPath('/years/', 1100), bakedTileBandsPath('years', 1200)]).toEqual([
        '/years/1100/bands.tiles.bin',
        'years/1200/bands.tiles.bin',
      ])
    })

    it('files a tile no polity reaches as nothing, and a tile holding only a tribe as a block', () => {
      const baked = bakedThenRead()
      expect([baked.tile(2), baked.tile(8)?.polities.map(({ count }) => count)]).toEqual([
        null,
        [0, 0, 0, 0],
      ])
    })

    it('files each tile its own distances: two tiles of one polity do not read alike', () => {
      const baked = bakedThenRead()
      // The lone sovereign stands in tiles 3 and 6, over 8 rows of cells in the one and 4 in the other.
      expect(baked.tile(3)?.polities[2]?.count).not.toBe(baked.tile(6)?.polities[2]?.count)
    })

    it('reads a tile once and keeps it', () => {
      const baked = bakedThenRead()
      expect(baked.tile(0)).toBe(baked.tile(0))
    })

    // Node and the browser round the projection apart in its last digit, which moves a vertex of the cut (CORE-412).
    it('measures on the spot, it alone, a polity whose cut differs from the build’s', () => {
      // One tile over the whole map, so the moved polity and the two the build measured stand in the same tile.
      const whole = { x0: 0, y0: 0, x1: 40, y1: 40 }
      const bytes = bakeYearTileBands(prepareYearFills(REGIONS, GRID, BAND), 64)
      const baked = readBakedTileBands(bytes.slice().buffer, 'bands.tiles.bin')
      const moved = prepareYearFills(MOVED, GRID, BAND)
      const laid = moved.cutTile(whole, baked.tile(0))
      const measuredThere = prepareYearFills(MOVED, GRID, BAND).cutTile(whole)
      expect([
        laid[2]?.levelKm?.map((level) => [...level]),
        laid.slice(0, 3).map(readsAsFiled),
        moved.measuredDespiteBuild(),
      ]).toEqual([measuredThere[2]?.levelKm?.map((level) => [...level]), [true, true, false], 1])
    })

    it('counts the fills measured despite the build over the tiles cut, not once a year', () => {
      const baked = bakedThenRead()
      const moved = prepareYearFills(MOVED, GRID, BAND)
      moved.cutTile(tileCells(TILES, 3), baked.tile(3))
      moved.cutTile(tileCells(TILES, 6), baked.tile(6))
      expect(moved.measuredDespiteBuild()).toBe(2)
    })

    it('measures every banded polity of a tile handed no distances', () => {
      const year = prepareYearFills(REGIONS, GRID, BAND)
      const fills = year.cutTile(tileCells(TILES, 0), null)
      expect([readsAsFiled(fills[0]), year.measuredDespiteBuild()]).toEqual([false, 0])
    })

    it('lays nothing on a year prepared without a band, whatever the tile’s distances', () => {
      const baked = bakedThenRead()
      const fills = prepareYearFills(REGIONS, GRID, null).cutTile(
        tileCells(TILES, 0),
        baked.tile(0)
      )
      expect(fills.map((fill) => fill.levelKm)).toEqual([
        undefined,
        undefined,
        undefined,
        undefined,
      ])
    })
  })

  describe('managed errors', () => {
    it('refuses to file blocks that are not one a tile', () => {
      expect(() => encodeBakedTileBands([null, null], GRID, TILE)).toThrow(
        /2 blocks for 9 tiles of 16 cells/
      )
    })

    it('refuses a tile size that counts nothing, at the build', () => {
      const year = prepareYearFills(REGIONS, GRID, BAND)
      expect(() => bakeYearTileBands(year, 0)).toThrow(RangeError)
    })

    it('refuses to file a year prepared without a band', () => {
      expect(() => bakeYearTileBands(prepareYearFills(REGIONS, GRID, null), TILE)).toThrow(
        /prepared without a band/
      )
    })

    it('files a year for the grid it was prepared on', () => {
      const wide = { segX: 48, segY: 32 }
      const bytes = bakeYearTileBands(prepareYearFills(REGIONS, wide, BAND), TILE)
      expect(readBakedTileBands(bytes.slice().buffer, 'f').grid).toEqual(wide)
    })

    it('refuses to file a distance that is not a number', () => {
      const broken = {
        vertices: [0.5, 0.5],
        indices: [0, 0, 0],
        levelKm: [new Float32Array([Number.NaN])],
      } as unknown as IndexedFill
      expect(() =>
        bakeYearTileBands({ cutTile: () => [broken], grid: GRID, measured: true }, TILE)
      ).toThrow(/not a number/)
    })

    it('refuses bytes that are not a year’s distances filed by tile', () => {
      const good = bakeYearTileBands(prepareYearFills(REGIONS, GRID, BAND), TILE)
      const edited = (edit: (view: DataView) => void): Uint8Array => {
        const bytes = good.slice()
        edit(new DataView(bytes.buffer))
        return bytes
      }
      expect(
        [
          new Uint8Array(3),
          edited((view) => {
            view.setUint8(0, 0)
          }),
          edited((view) => {
            view.setUint8(4, 9)
          }),
          edited((view) => {
            view.setUint32(20, 8, true)
          }),
          edited((view) => {
            view.setUint32(16, 0, true)
          }),
          edited((view) => {
            view.setUint32(16, 8, true)
          }),
          good.slice(0, 30),
          good.slice(0, good.length - 1),
          edited((view) => {
            view.setUint32(24, 4, true)
          }),
        ].map(refusal)
      ).toEqual([
        '3 bytes',
        'not its opening bytes',
        `version 9, ${String(BAKED_TILE_BANDS_VERSION)} expected`,
        '8 tiles filed, 9 in its grid',
        'a grid of 40 × 40 in tiles of 0 cells',
        '9 tiles filed, 25 in its grid',
        '30 bytes for 9 tiles',
        'tile 8 filed past the end of the file',
        'tile 0 filed past the end of the file',
      ])
    })

    it('refuses a tile that is not one of the file’s', () => {
      const baked = bakedThenRead()
      expect([9, -1, 1.5].map((tile) => () => baked.tile(tile))).toSatisfy(
        (asks: (() => unknown)[]) =>
          asks.every((ask) => {
            try {
              ask()
              return false
            } catch (error: unknown) {
              return error instanceof RangeError
            }
          })
      )
    })

    it('refuses distances filed for another grid, before laying any', () => {
      const baked = bakedThenRead()
      const other = prepareYearFills(REGIONS, { segX: 48, segY: 48 }, BAND)
      expect(() => other.cutTile({ x0: 0, y0: 0, x1: 16, y1: 16 }, baked.tile(0))).toThrow(
        /grid of 40×40, cut on 48×48/
      )
    })
  })

  describe('unmanaged errors', () => {
    it('names the tile whose block is not a tile’s distances, when it is asked and not before', () => {
      const good = bakeYearTileBands(prepareYearFills(REGIONS, GRID, BAND), TILE)
      const bytes = good.slice()
      const view = new DataView(bytes.buffer)
      // Tile 0's block no longer opens as a `bakedBands` file.
      bytes[view.getUint32(24, true)] = 0
      const baked = readBakedTileBands(bytes.buffer, 'f')
      expect([baked.tile(1) === null, () => baked.tile(0)]).toSatisfy(
        ([other, ask]: [boolean, () => unknown]) => {
          try {
            ask()
            return false
          } catch (error: unknown) {
            return (
              !other &&
              (error as Error).message.startsWith("f, tile 0 is not a year's baked distances")
            )
          }
        }
      )
    })
  })

  describe('edge cases', () => {
    it('files a year of no polity as tiles of nothing, the header and the tiles’ places alone', () => {
      const bytes = bakeYearTileBands(prepareYearFills([], GRID, BAND), TILE)
      const baked = readBakedTileBands(bytes.slice().buffer, 'f')
      expect([bytes.length, Array.from({ length: 9 }, (_, tile) => baked.tile(tile))]).toEqual([
        24 + 8 * 9,
        Array(9).fill(null),
      ])
    })

    it('files one tile when a tile is wider than the map', () => {
      const bytes = bakeYearTileBands(prepareYearFills(REGIONS, GRID, BAND), 64)
      const baked = readBakedTileBands(bytes.slice().buffer, 'f')
      const year = prepareYearFills(REGIONS, GRID, BAND)
      const cells = { x0: 0, y0: 0, x1: 40, y1: 40 }
      expect([
        widestGap(year.cutTile(cells), year.cutTile(cells, baked.tile(0))) <= HALF_STEP,
        year.measuredDespiteBuild(),
      ]).toEqual([true, 0])
    })
  })
})
