import { describe, expect, it, vi } from 'vitest'

import { tileCount, tileGrid } from '@europe-historical-atlas/core/geo/tileGrid'
import { FILL_TILE_CELLS } from '@europe-historical-atlas/core/pipeline/fillTileRanges'

import { WORLD_WIDTH } from '../../scene/world'

import { frameLots, joinRest, layFrameFirst, tileBlocks } from './frameFirst'

import type { LotBlocks, TileLot } from './frameFirst'
import type { FillLayer } from '../../scene/political/fills/fillLayer'
import type { TileBandsRead } from '../bakedTileBandsSource'
import type { PipelineContext } from '../pipelineContext'
import type { BakedBands } from '@europe-historical-atlas/core/pipeline/bakedBands'
import type { BakedTileBands } from '@europe-historical-atlas/core/pipeline/bakedTileBands'
import type { FillArrays } from '@europe-historical-atlas/core/pipeline/fillBuffers'

// ATLAS-638: a year's fills laid where the reader looks first — the tiles in frame, then the others.

/** A grid of four tiles a side: sixteen tiles, 0 to 15, row by row. */
const GRID = { segX: 4 * FILL_TILE_CELLS, segY: 4 * FILL_TILE_CELLS }

/** A plane as deep as it is wide. */
const RELIEF = { grid: GRID, worldDepth: WORLD_WIDTH }

/** Half the plane's side: the plane runs from `−HALF` to `HALF` on both axes. */
const HALF = WORLD_WIDTH / 2

/** How many tiles the grid holds. */
const COUNT = tileCount(tileGrid(GRID, FILL_TILE_CELLS))

/**
 * A stand-in for a tile's distances, told apart by its tile.
 * @param tile - the tile
 * @returns the block
 */
function block(tile: number): BakedBands {
  return { grid: GRID, polities: [{ count: tile, print: tile }], levels: [] }
}

/**
 * A source of distances by tile answering one read.
 * @param read - the read
 * @returns the pipeline's slice that holds it
 */
function assetsReading(read: TileBandsRead): Pick<PipelineContext, 'assets'> {
  return {
    assets: { bakedTileBands: { load: () => Promise.resolve(read) } },
  } as unknown as Pick<PipelineContext, 'assets'>
}

/**
 * A file of distances whose every tile reads, but those told to fail.
 * @param failing - the tiles whose block does not read
 * @returns the file
 */
function file(failing: readonly number[] = []): BakedTileBands {
  return {
    grid: GRID,
    tileCells: FILL_TILE_CELLS,
    tile: (tile) => {
      if (failing.includes(tile)) throw new Error(`tile ${String(tile)} does not read`)
      return tile % 2 === 0 ? block(tile) : null
    },
  }
}

/**
 * What the console heard while something ran.
 * @param run - what runs
 * @returns what it gave, and the lines of each level
 */
async function heard<T>(
  run: () => Promise<T> | T
): Promise<{ out: T; warns: number; errors: number }> {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
  const error = vi.spyOn(console, 'error').mockImplementation(() => undefined)
  const out = await run()
  const counts = { warns: warn.mock.calls.length, errors: error.mock.calls.length }
  warn.mockRestore()
  error.mockRestore()
  return { out, ...counts }
}

/** Some fills, told apart by name. */
const fills = (name: string): FillArrays => ({ name }) as unknown as FillArrays

describe('frameLots', () => {
  describe('happy path', () => {
    it('puts the tiles under the camera’s footprint first, every other tile after', () => {
      // The north-west quarter of the plane: tiles 0, 1, 4 and 5.
      const lots = frameLots(
        { frame: () => ({ minX: -HALF, maxX: -0.1, minZ: -HALF, maxZ: -0.1 }) },
        RELIEF
      )
      expect(lots?.first).toEqual([0, 1, 4, 5])
      expect(lots?.rest).toEqual([2, 3, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15])
    })
  })

  describe('variants', () => {
    it('lays the year whole when the host hands no camera, or the camera is not placed yet', () => {
      expect([frameLots({}, RELIEF), frameLots({ frame: () => null }, RELIEF)]).toEqual([
        null,
        null,
      ])
    })
  })

  describe('edge cases', () => {
    it('lays the year whole when every tile is in frame: two lots would be one', () => {
      const all = { minX: -99, maxX: 99, minZ: -99, maxZ: 99 }
      expect(frameLots({ frame: () => all }, RELIEF)).toBeNull()
    })

    it('lays the year whole when the camera looks off the map: no tile is in frame', () => {
      const off = { minX: 50, maxX: 60, minZ: 50, maxZ: 60 }
      expect(frameLots({ frame: () => off }, RELIEF)).toBeNull()
    })

    it('never names a tile twice, nor leaves one out', () => {
      const lots = frameLots({ frame: () => ({ minX: -1, maxX: 1, minZ: -1, maxZ: 1 }) }, RELIEF)
      const both = [...(lots?.first ?? []), ...(lots?.rest ?? [])].sort((a, b) => a - b)
      expect(both).toEqual(Array.from({ length: COUNT }, (_, tile) => tile))
    })
  })

  // L3, L4: N/A — nothing is handled: no footprint is an answer, the year laid whole.
})

describe('tileBlocks', () => {
  const LOTS = { first: [0, 1], rest: [2, 3] }

  describe('happy path', () => {
    it('reads each lot’s distances from the file, in the lot’s order, an empty tile as none', async () => {
      const read: TileBandsRead = { kind: 'file', bands: file() }
      const blocks = await tileBlocks(assetsReading(read), 1200, GRID, LOTS)
      expect(blocks).toEqual({
        ...LOTS,
        firstBaked: [block(0), null],
        restBaked: [block(2), null],
        stale: false,
      })
    })
  })

  describe('managed errors', () => {
    // The dev, 2026-12-05: never the year's failure — measured, and told on screen.
    it('leaves the worker measuring and says the map stale when the file is missing or unreadable', async () => {
      const blocks = await Promise.all(
        (['missing', 'unreadable'] as const).map((why) =>
          tileBlocks(assetsReading({ kind: 'stale', why }), 1200, GRID, LOTS)
        )
      )
      expect(blocks).toEqual(
        [0, 1].map(() => ({ ...LOTS, firstBaked: null, restBaked: null, stale: true }))
      )
    })

    it('leaves the worker measuring and says nothing stale where the composition measures every year', async () => {
      const blocks = await tileBlocks(assetsReading({ kind: 'measured' }), 1200, GRID, LOTS)
      expect(blocks).toEqual({ ...LOTS, firstBaked: null, restBaked: null, stale: false })
    })
  })

  describe('unmanaged errors', () => {
    it('says the map stale, with an error in the console, when one tile of the file does not read', async () => {
      const read: TileBandsRead = { kind: 'file', bands: file([3]) }
      const { out, errors } = await heard(() => tileBlocks(assetsReading(read), 1200, GRID, LOTS))
      expect([out, errors]).toEqual([
        { ...LOTS, firstBaked: null, restBaked: null, stale: true },
        1,
      ])
    })
  })

  describe('edge cases', () => {
    it('measures, and says nothing stale, a file filed for another grid: the panel asked for another map', async () => {
      const read: TileBandsRead = { kind: 'file', bands: file() }
      const { out, warns } = await heard(() =>
        tileBlocks(assetsReading(read), 1200, { segX: 8, segY: 8 }, LOTS)
      )
      expect([out.firstBaked, out.stale, warns]).toEqual([null, false, 1])
    })
  })
})

describe('layFrameFirst', () => {
  const BLOCKS: LotBlocks = {
    first: [5],
    rest: [0, 1],
    firstBaked: [block(5)],
    restBaked: null,
    stale: true,
  }

  describe('happy path', () => {
    it('lays the tiles in frame, then asks the others, and hands the first with the rest on its way', async () => {
      const asked: TileLot[] = []
      const lay = vi.fn((lot: TileLot) => {
        asked.push(lot)
        return Promise.resolve(fills(lot.step))
      })
      const laid = await layFrameFirst(lay, 1200, BLOCKS)
      expect(asked).toEqual([
        { step: 'cut', tiles: [5], bakedTiles: [block(5)] },
        { step: 'rest', tiles: [0, 1], bakedTiles: null },
      ])
      expect([laid.fillArrays, await laid.rest, laid.staleBands]).toEqual([
        fills('cut'),
        fills('rest'),
        true,
      ])
    })
  })

  describe('variants', () => {
    it('asks the others only once the tiles in frame are back: the worker lays them first', async () => {
      let release: (arrays: FillArrays) => void = () => undefined
      const lay = vi.fn((lot: TileLot) =>
        lot.step === 'cut'
          ? new Promise<FillArrays>((settle) => (release = settle))
          : Promise.resolve(fills('rest'))
      )
      const laying = layFrameFirst(lay, 1200, BLOCKS)
      await Promise.resolve()
      const before = lay.mock.calls.length
      release(fills('cut'))
      await laying
      expect([before, lay.mock.calls.length]).toEqual([1, 2])
    })
  })

  describe('managed errors', () => {
    it('says in the console that the tiles out of frame could not be laid, the year laid all the same', async () => {
      const lay = vi.fn((lot: TileLot) =>
        lot.step === 'cut'
          ? Promise.resolve(fills('cut'))
          : Promise.reject(new Error('worker gone'))
      )
      const { out, errors } = await heard(async () => {
        const laid = await layFrameFirst(lay, 1200, BLOCKS)
        await laid.rest?.catch(() => undefined)
        return laid.fillArrays
      })
      expect([out, errors]).toEqual([fills('cut'), 1])
    })
  })

  describe('unmanaged errors', () => {
    it('fails, asking nothing more, when the tiles in frame cannot be laid: the year’s failure', async () => {
      const lay = vi.fn(() => Promise.reject(new Error('cut failed')))
      await expect(layFrameFirst(lay, 1200, BLOCKS)).rejects.toThrow('cut failed')
      expect(lay.mock.calls.length).toBe(1)
    })
  })

  // L5: N/A — an empty lot is refused by the worker's cut (`cutFillTiles`), and `frameLots` never makes one.
})

/**
 * The pipeline's slice the rest is joined through.
 * @param over - what differs: whether the layer still takes tiles, whether the app is gone
 * @param over.taken - whether the layer takes the tiles
 * @param over.disposed - whether the app is gone
 * @param over.shown - the year on screen — the year joined, unless given
 * @returns the slice, its spies
 */
function world(over: { taken?: boolean; disposed?: boolean; shown?: number } = {}) {
  const addFills = vi.fn(() => over.taken ?? true)
  const forgetYear = vi.fn()
  const reportAssetFailure = vi.fn()
  const context = {
    layers: { addFills, forgetYear },
    ui: { reportAssetFailure },
    isDisposed: () => over.disposed ?? false,
    sources: { askedYear: over.shown ?? 1200 },
  } as unknown as Pick<PipelineContext, 'layers' | 'ui' | 'isDisposed' | 'sources'>
  return { context, addFills, forgetYear, reportAssetFailure }
}

describe('joinRest', () => {
  const LAYER = { name: 'layer' } as unknown as FillLayer

  describe('happy path', () => {
    it('adds the other tiles to the very layer the first were laid in, once they come', async () => {
      const { context, addFills } = world()
      const { warns } = await heard(async () => {
        joinRest(context, 1200, LAYER, Promise.resolve(fills('rest')))
        await Promise.resolve()
      })
      expect([addFills.mock.calls, warns]).toEqual([[[LAYER, fills('rest')]], 0])
    })
  })

  describe('managed errors', () => {
    it('says in the console that the tiles came for a layer already freed, and drops them', async () => {
      const { context } = world({ taken: false })
      const { warns } = await heard(async () => {
        joinRest(context, 1200, LAYER, Promise.resolve(fills('rest')))
        await Promise.resolve()
      })
      expect(warns).toBe(1)
    })

    it('tells the reader, as a year that does not load, when the tiles of the year on screen could not be laid', async () => {
      const { context, addFills, forgetYear, reportAssetFailure } = world()
      const failure = new Error('worker gone')
      joinRest(context, 1200, LAYER, Promise.reject(failure))
      await Promise.resolve()
      await Promise.resolve()
      expect([
        addFills.mock.calls.length,
        reportAssetFailure.mock.calls,
        forgetYear.mock.calls,
      ]).toEqual([0, [['regions', failure]], []])
    })

    // Review QUAL-001: the reader is on another map — no message out of place, and no year brought back with holes.
    it('tells nothing and frees the year from the years set aside when it is no longer on screen', async () => {
      const { context, forgetYear, reportAssetFailure } = world({ shown: 1300 })
      joinRest(context, 1200, LAYER, Promise.reject(new Error('worker gone')))
      await Promise.resolve()
      await Promise.resolve()
      expect([reportAssetFailure.mock.calls.length, forgetYear.mock.calls]).toEqual([0, [[1200]]])
    })
  })

  describe('edge cases', () => {
    it('does nothing once the app is gone, whether the tiles came or failed', async () => {
      const { context, addFills, forgetYear, reportAssetFailure } = world({ disposed: true })
      joinRest(context, 1200, LAYER, Promise.resolve(fills('rest')))
      joinRest(context, 1200, LAYER, Promise.reject(new Error('late')))
      await Promise.resolve()
      await Promise.resolve()
      expect([
        addFills.mock.calls.length,
        reportAssetFailure.mock.calls.length,
        forgetYear.mock.calls.length,
      ]).toEqual([0, 0, 0])
    })
  })

  // L4: N/A — a lot that is not the layer's makes `addFills` throw, a defect the error net hears.
})
