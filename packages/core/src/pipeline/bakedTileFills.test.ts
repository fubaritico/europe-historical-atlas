import { describe, expect, it } from 'vitest'

import { tileCells, tileCount, tileGrid } from '../geo/tileGrid'

import { BAND_STEPS_PER_KM } from './bakedBands'
import {
  bakeYearTileFills,
  bakedTileFillsPath,
  encodeBakedTileFills,
  readBakedTileFills,
} from './bakedTileFills'
import { layFills } from './fillBuffers'
import { decodeTileFills, encodeTileFills } from './tileFillBlock'
import { prepareYearFills } from './vassalBands'

import type { BakedTileFills } from './bakedTileFills'
import type { FillArrays, FillLayRequest } from './fillBuffers'
import type { FillBand, FillRegion } from './vassalBands'

// ATLAS-638: a year's fills written by the build, tile by tile, ready to lay — nothing cut, nothing measured.

/** A frame of ten degrees, the reach of the atlas's cut. */
const BAND: FillBand = { bounds: { west: 0, east: 10, south: 40, north: 50 }, reachKm: 40 }

/** The grid the fills are cut on. */
const GRID = { segX: 40, segY: 40 }

/** Cells along a tile's side: three tiles a side, the last one narrower (16, 16, 8). */
const TILE = 16

/** The tiles of the grid. */
const TILES = tileGrid(GRID, TILE)

/** Half a step of a vertex's place in the widest tile, in `u` — and a float's rounding. */
const HALF_PLACE = (0.5 * (TILE / GRID.segX)) / 65535 + 1e-7

/** Half a step of a filed distance, km. */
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

/** Who is banded, as the build reads it from the regions. */
const BANDED = REGIONS.map((region) => region.banded === true)

/**
 * The year's file as the build writes it — its blocks left as they are — read back as the page reads it.
 * @param key - the year's key
 * @returns the fills, by tile
 */
function bakedThenRead(key = 'k1'): BakedTileFills {
  const bytes = bakeYearTileFills({
    year: prepareYearFills(REGIONS, GRID, BAND),
    tileCells: TILE,
    key,
    banded: BANDED,
    pack: (block) => block,
  })
  return readBakedTileFills(bytes.slice().buffer, 'fills.tiles.bin')
}

/** What every request of these tests shares: flat ground, two levels of one grey, the regions and their band. */
const REQUEST: FillLayRequest = {
  regions: REGIONS,
  grid: GRID,
  tintLevels: [0, 1].map(() => REGIONS.map(() => ({ r: 10, g: 20, b: 30 }))),
  bandDepths: [0, 1, 0, 0],
  band: BAND,
  heights: new Float32Array((GRID.segX + 1) * (GRID.segY + 1)),
  worldWidth: 100,
  worldDepth: 100,
  tileCells: TILE,
}

/**
 * Some tiles laid from the file.
 * @param baked - the file
 * @param tiles - the tiles
 * @returns their fills' arrays
 */
function laidReady(baked: BakedTileFills, tiles: number[]): FillArrays {
  return layFills({
    ...REQUEST,
    tiles,
    readyTiles: {
      // A copy of each block: the worker is handed buffers of their own.
      blocks: tiles.map((tile) => baked.block(tile)?.slice().buffer ?? null),
      banded: baked.banded,
      levels: baked.levels,
    },
  })
}

/**
 * The widest gap between two runs of numbers.
 * @param a - one run
 * @param b - the other, of the same length
 * @returns the gap; `NaN` when the lengths differ
 */
function widest(a: ArrayLike<number>, b: ArrayLike<number>): number {
  if (a.length !== b.length) return Number.NaN
  let gap = 0
  for (let i = 0; i < a.length; i++) gap = Math.max(gap, Math.abs((a[i] ?? 0) - (b[i] ?? 0)))
  return gap
}

/**
 * What reading some bytes says.
 * @param bytes - the bytes
 * @returns `read`, or the refusal without the file's name
 */
function refusal(bytes: Uint8Array): string {
  try {
    readBakedTileFills(bytes.slice().buffer, 'f')
    return 'read'
  } catch (error: unknown) {
    return (error as Error).message.replace(/^f is not a year's fills filed by tile: /, '')
  }
}

describe("a year's fills written by the build, tile by tile", () => {
  describe('happy path', () => {
    it('reads every tile as its cut: the same triangles, each vertex within half a step of its place', () => {
      const baked = bakedThenRead()
      const year = prepareYearFills(REGIONS, GRID, BAND)
      const same = Array.from({ length: tileCount(TILES) }, (_, tile) => {
        const cut = year.cutTile(tileCells(TILES, tile))
        const block = baked.block(tile)
        if (block === null) return cut.every((fill) => fill.indices.length === 0)
        const read = decodeTileFills(block.slice().buffer, baked.shape(tile), 't')
        return cut.every(
          (fill, region) =>
            widest(fill.indices, read[region]?.indices ?? []) === 0 &&
            widest(fill.vertices, read[region]?.vertices ?? []) <= HALF_PLACE
        )
      })
      expect(same).toEqual(Array(9).fill(true))
    })

    it('reads each banded fill within half a step of its measured distances, the unbanded one with none', () => {
      const baked = bakedThenRead()
      const cut = prepareYearFills(REGIONS, GRID, BAND).cutTile(tileCells(TILES, 0))
      const read = decodeTileFills(
        baked.block(0)?.slice().buffer ?? new ArrayBuffer(0),
        baked.shape(0),
        't'
      )
      const gaps = [0, 1].map((region) =>
        Math.max(
          ...(cut[region]?.levelKm ?? []).map((level, at) =>
            widest(
              level.map((km) => Math.max(-127 / 3, Math.min(127 / 3, km))),
              read[region]?.levelKm?.[at] ?? []
            )
          )
        )
      )
      expect([gaps.every((gap) => gap <= HALF_STEP), read[3]?.levelKm]).toEqual([true, undefined])
    })

    it('lays the tiles asked as the cut lays them: the same triangles, the same tints, vertices within a step', () => {
      const tiles = [0, 1, 3, 4]
      const ready = laidReady(bakedThenRead(), tiles)
      const cut = layFills({ ...REQUEST, tiles })
      expect([
        widest(ready.indices, cut.indices),
        widest(ready.tints[1] ?? [], cut.tints[1] ?? []),
        widest(ready.bandDepth, cut.bandDepth),
        widest(ready.positions, cut.positions) <= 2 * HALF_PLACE * 100,
        ready.tileRanges?.length,
      ]).toEqual([0, 0, 0, true, cut.tileRanges?.length])
    })

    it('keeps the year it was written for: its key, its grid, its tiles, who is banded, the levels', () => {
      const { key, grid, tileCells: cells, banded, levels } = bakedThenRead('a.b.3')
      expect({ key, grid, cells, banded, levels }).toEqual({
        key: 'a.b.3',
        grid: GRID,
        cells: TILE,
        banded: [true, true, true, false],
        levels: 2,
      })
    })

    it('files a tile no polity reaches as nothing', () => {
      expect(bakedThenRead().block(2)).toBeNull()
    })

    it('names the file in the year folder', () => {
      expect(bakedTileFillsPath('/years/', 1100)).toBe('/years/1100/fills.tiles.bin')
    })
  })

  describe('edge cases', () => {
    it('reads a vertex on a tile line at the same place from both tiles', () => {
      const baked = bakedThenRead()
      // The lone sovereign runs from v = 0.6 to 0.9 across the line v = 0.8 between tiles 3 and 6.
      const onLine = [3, 6].map((tile) => {
        const fill = decodeTileFills(
          baked.block(tile)?.slice().buffer ?? new ArrayBuffer(0),
          baked.shape(tile),
          't'
        )[2]
        const found = new Set<number>()
        fill?.vertices.forEach((value, i) => {
          if (i % 2 === 1 && Math.abs(value - 0.8) < 1e-4) found.add(value)
        })
        return [...found]
      })
      expect([onLine[0]?.length, onLine[0]]).toEqual([1, onLine[1]])
    })

    it('lays an empty tile among the tiles asked as nothing more', () => {
      const baked = bakedThenRead()
      expect(laidReady(baked, [0, 2]).indices.length).toBe(laidReady(baked, [0]).indices.length)
    })
  })

  describe('error handling', () => {
    it('refuses bytes that are not the file, a file of another version, and a file cut short', () => {
      const bytes = encodeBakedTileFills(Array<null>(9).fill(null), {
        grid: GRID,
        tileCells: TILE,
        key: 'k',
        banded: BANDED,
        levels: 2,
      })
      const other = bytes.slice()
      other[4] = 9
      expect([
        refusal(new Uint8Array(40)),
        refusal(other),
        refusal(bytes.slice(0, bytes.length - 4)),
        refusal(bytes),
      ]).toEqual([
        'not its opening bytes',
        'version 9, 1 expected',
        `${String(bytes.length - 4)} bytes for 9 tiles`,
        'read',
      ])
    })

    it('refuses to file blocks that are not one a tile, and a key that is empty', () => {
      const year = { grid: GRID, tileCells: TILE, key: 'k', banded: BANDED, levels: 2 }
      expect(
        [
          () => encodeBakedTileFills([null], year),
          () => encodeBakedTileFills(Array<null>(9).fill(null), { ...year, key: '' }),
        ].map((file) => {
          try {
            file()
            return 'filed'
          } catch (error: unknown) {
            return (error as Error).name
          }
        })
      ).toEqual(['RangeError', 'RangeError'])
    })

    it('refuses a year prepared without a band, whose banded fills would hold no distance', () => {
      expect(() =>
        bakeYearTileFills({
          year: prepareYearFills(REGIONS, GRID, null),
          tileCells: TILE,
          key: 'k',
          banded: BANDED,
          pack: (block) => block,
        })
      ).toThrow('prepared without a band')
    })

    it('refuses to write a fill in a tile it does not stand in', () => {
      const cut = prepareYearFills(REGIONS, GRID, BAND).cutTile(tileCells(TILES, 0))
      const shape = { grid: GRID, cells: tileCells(TILES, 8), banded: BANDED, levels: 2 }
      expect(() => encodeTileFills(cut, shape)).toThrow('outside its tile')
    })

    it('refuses to write a banded fill whose distances are not one per vertex', () => {
      const cut = prepareYearFills(REGIONS, GRID, BAND).cutTile(tileCells(TILES, 0))
      const [first, ...others] = cut
      if (first?.levelKm === undefined) throw new Error('test: the first fill is not measured')
      const short = { ...first, levelKm: first.levelKm.map((level) => level.slice(1)) }
      const shape = { grid: GRID, cells: tileCells(TILES, 0), banded: BANDED, levels: 2 }
      expect(() => encodeTileFills([short, ...others], shape)).toThrow('not one per vertex')
    })

    it('refuses a block read for a year that bands other regions, and a block cut short', () => {
      const baked = bakedThenRead()
      const block = baked.block(0)?.slice().buffer ?? new ArrayBuffer(0)
      const shape = baked.shape(0)
      expect(
        [
          () => decodeTileFills(block, { ...shape, banded: [false, true, true, false] }, 't'),
          () => decodeTileFills(block.slice(0, block.byteLength - 1), shape, 't'),
        ].map((read) => {
          try {
            read()
            return 'read'
          } catch (error: unknown) {
            return (error as Error).message.replace(/\d+/g, 'N')
          }
        })
      ).toEqual([
        "t is not a tile's fills: region N is banded in one of the file and the year, not the other",
        "t is not a tile's fills: N bytes, N told by its fills",
      ])
    })

    it('refuses ready tiles with no tile asked, beside distances, not one block a tile, for no tile or a tile twice', () => {
      const baked = bakedThenRead()
      const ready = { blocks: [null], banded: baked.banded, levels: baked.levels }
      expect(
        [
          () => layFills({ ...REQUEST, readyTiles: ready }),
          () => layFills({ ...REQUEST, tiles: [2], readyTiles: ready, bakedTiles: [null] }),
          () => layFills({ ...REQUEST, tiles: [1, 2], readyTiles: ready }),
          () => layFills({ ...REQUEST, tiles: [], readyTiles: { ...ready, blocks: [] } }),
          () =>
            layFills({ ...REQUEST, tiles: [2, 2], readyTiles: { ...ready, blocks: [null, null] } }),
        ].map((lay) => {
          try {
            lay()
            return 'laid'
          } catch (error: unknown) {
            return (error as Error).message.slice(0, 40)
          }
        })
      ).toEqual([
        'fill layer: the distances of some tiles ',
        'fill layer: ready tiles given beside the',
        'fill layer: 1 ready blocks of 4 regions ',
        'fill tiles: no tile asked',
        'fill tiles: a tile is asked twice among ',
      ])
    })
  })
})
