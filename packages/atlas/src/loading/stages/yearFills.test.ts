import { describe, expect, it, vi } from 'vitest'

import { FILL_TILE_CELLS } from '@europe-historical-atlas/core/pipeline/fillTileRanges'

import { WORLD_WIDTH } from '../../scene/world'
import { AUTHORED_YEAR } from '../testing/yearFixtures'

import { laidLots } from './yearFills'

import type { TileBandsRead } from '../bakedTileBandsSource'
import type { TileFillsRead } from '../bakedTileFillsSource'
import type { PipelineContext } from '../pipelineContext'
import type { workerSteps } from '../workerSteps'
import type { BakedBands } from '@europe-historical-atlas/core/pipeline/bakedBands'
import type { FillArrays, FillLayRequest } from '@europe-historical-atlas/core/pipeline/fillBuffers'
import type { SettledYear } from '@europe-historical-atlas/core/pipeline/settleYear'

// ATLAS-396, ATLAS-638: what reaches the worker for a year's fills — the whole year, or its tiles in frame first.

/** A grid of four tiles a side. */
const GRID = { segX: 4 * FILL_TILE_CELLS, segY: 4 * FILL_TILE_CELLS }

/** The relief the fills are laid on. */
const RELIEF = { grid: GRID, heights: new Float32Array(4), worldDepth: WORLD_WIDTH }

/** The year as the worker settled it — its tints and band depths alone are read here. */
const SETTLED = { tintLevels: [[]], bandDepths: [] } as unknown as SettledYear

/** The whole year's distances, a stand-in told by identity. */
const WHOLE_BANDS = { grid: GRID, polities: [], levels: [] } as BakedBands

/** A footprint over the north-west quarter of the plane: tiles 0, 1, 4 and 5. */
const NORTH_WEST = { minX: -WORLD_WIDTH / 2, maxX: -0.1, minZ: -WORLD_WIDTH / 2, maxZ: -0.1 }

/**
 * The pipeline's world, with a compute that records what it is asked.
 * @param over - what differs from a host with no camera and nothing baked
 * @param over.frame - the camera's footprint
 * @param over.tileBands - what the distances by tile read as
 * @param over.bands - the whole year's distances, or a failure to read them
 * @param over.tileFills - what the fills written by the build read as
 * @param over.failReady - `true` for a compute that fails to lay ready tiles
 * @param over.failReadyRest - `true` for a compute that fails to lay the ready tiles out of frame alone
 * @returns the world, the requests and the steps timed
 */
function world(
  over: {
    frame?: PipelineContext['frame']
    tileBands?: TileBandsRead
    bands?: () => Promise<BakedBands | null>
    tileFills?: TileFillsRead
    failReady?: boolean
    failReadyRest?: boolean
  } = {}
) {
  const requests: FillLayRequest[] = []
  const timed: string[] = []
  const told: number[] = []
  const context = {
    ...(over.frame === undefined ? {} : { frame: over.frame }),
    // The year asked is the fixture's, on screen; what the reader is told of a stale map is recorded.
    sources: { askedYear: AUTHORED_YEAR.year },
    ui: { reportStaleMap: (year: number) => told.push(year) },
    assets: {
      bakedBands: { load: over.bands ?? (() => Promise.resolve(null)) },
      bakedTileBands: { load: () => Promise.resolve(over.tileBands ?? { kind: 'measured' }) },
      // Nothing written ready to lay unless a test hands a file.
      bakedTileFills: { load: () => Promise.resolve(over.tileFills ?? { kind: 'cut' }) },
    },
    box: {
      compute: {
        layFills: (request: FillLayRequest) => {
          requests.push(request)
          const failing =
            over.failReady === true || (over.failReadyRest === true && request.tiles?.length === 12)
          if (failing && request.readyTiles !== undefined)
            return Promise.reject(new Error('a block that does not read'))
          return Promise.resolve({ lot: requests.length } as unknown as FillArrays)
        },
      },
    },
    clock: { now: () => 0, measure: (name: string) => timed.push(name) },
  } as unknown as PipelineContext
  return { context, requests, timed, told }
}

/** The worker's steps, said to nobody. */
const STEPS = {
  cut: vi.fn(),
  cutDone: <T>(value: T): T => value,
} as unknown as ReturnType<typeof workerSteps>

/**
 * A year's fills asked of the worker.
 * @param context - the pipeline's world
 * @param frameFirst - whether the tiles in frame come first
 * @returns the lots
 */
function lay(context: PipelineContext, frameFirst: boolean) {
  const authored = AUTHORED_YEAR.authored
  if (authored === undefined) throw new Error('test: the fixture is not authored')
  return laidLots(
    context,
    AUTHORED_YEAR,
    {
      settling: Promise.resolve(SETTLED),
      relief: RELIEF,
      frameFirst,
      bounds: authored.bbox,
      files: authored.year,
      key: () => 'key',
    },
    STEPS
  )
}

const block = (tile: number): BakedBands => ({
  ...WHOLE_BANDS,
  polities: [{ count: tile, print: 0 }],
})

describe('laidLots', () => {
  describe('happy path', () => {
    it('asks a whole year in one request, sorted by tile, with the whole year’s distances', async () => {
      const { context, requests, timed } = world({ bands: () => Promise.resolve(WHOLE_BANDS) })
      const laid = await lay(context, false)
      expect(requests.length).toBe(1)
      expect([
        requests[0]?.tileCells,
        requests[0]?.bakedBands,
        'tiles' in (requests[0] ?? {}),
        'bakedTiles' in (requests[0] ?? {}),
      ]).toEqual([FILL_TILE_CELLS, WHOLE_BANDS, false, false])
      expect([laid.rest, laid.staleFiles]).toEqual([null, false])
      expect(timed).toEqual([`atlas year ${String(AUTHORED_YEAR.year)} cut`])
    })
  })

  describe('variants', () => {
    it('asks the tiles in frame, then the others, each timed under its own step', async () => {
      const { context, requests, timed } = world({ frame: () => NORTH_WEST })
      const laid = await lay(context, true)
      await laid.rest
      expect(requests.map((request) => request.tiles)).toEqual([
        [0, 1, 4, 5],
        [2, 3, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15],
      ])
      // Nothing baked by tile: no key at all, the worker measures — and the whole year's distances are never read.
      expect(requests.map((request) => ['bakedTiles' in request, 'bakedBands' in request])).toEqual(
        [
          [false, false],
          [false, false],
        ]
      )
      const year = String(AUTHORED_YEAR.year)
      expect(timed).toEqual([`atlas year ${year} cut`, `atlas year ${year} rest`])
    })

    it('hands each lot the build’s distances for its own tiles', async () => {
      const tileBands: TileBandsRead = {
        kind: 'file',
        bands: { grid: GRID, tileCells: FILL_TILE_CELLS, tile: block },
      }
      const { context, requests } = world({ frame: () => NORTH_WEST, tileBands })
      await (
        await lay(context, true)
      ).rest
      expect(
        requests.map((request) => request.bakedTiles?.map((b) => b?.polities[0]?.count))
      ).toEqual([
        [0, 1, 4, 5],
        [2, 3, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15],
      ])
    })

    it('lays the year whole, though asked the frame first, when the host hands no camera', async () => {
      const { context, requests } = world()
      const laid = await lay(context, true)
      expect([requests.length, 'tiles' in (requests[0] ?? {}), laid.rest]).toEqual([1, false, null])
    })
  })

  describe('managed errors', () => {
    it('says the map stale and lets the worker measure when the distances by tile are missing', async () => {
      const { context, requests } = world({
        frame: () => NORTH_WEST,
        tileBands: { kind: 'stale', why: 'missing' },
      })
      const laid = await lay(context, true)
      await laid.rest
      expect([laid.staleFiles, requests.length, 'bakedTiles' in (requests[0] ?? {})]).toEqual([
        true,
        2,
        false,
      ])
    })
  })

  describe('unmanaged errors', () => {
    // ATLAS-407, unchanged: a whole year whose distances do not arrive fails, as the built site has it.
    it('fails a whole year whose distances cannot be read, asking the worker nothing', async () => {
      const { context, requests } = world({ bands: () => Promise.reject(new Error('HTTP 503')) })
      await expect(lay(context, false)).rejects.toThrow('HTTP 503')
      expect(requests.length).toBe(0)
    })
  })

  // L5: the frame holding every tile, or none, is `frameLots`' to say (`frameFirst.test.ts`): the year is laid whole.
})

/**
 * The year's fills as the build wrote them, every tile empty — the laying is the worker's, a stand-in here.
 * @param key - the key the file was written under
 * @returns the read
 */
function fillsFile(key = 'key'): TileFillsRead {
  return {
    kind: 'file',
    fills: {
      grid: GRID,
      tileCells: FILL_TILE_CELLS,
      key,
      banded: AUTHORED_YEAR.regions.map(() => false),
      levels: 2,
      block: () => null,
      shape: () => {
        throw new Error('test: no block is read here')
      },
    },
  }
}

describe('laidLots, from the fills the build wrote (ATLAS-638)', () => {
  describe('happy path', () => {
    it('lays a whole year from every tile of the file: nothing cut, no outline sent, no distance fetched', async () => {
      const bands = vi.fn(() => Promise.resolve(WHOLE_BANDS))
      const { context, requests } = world({ tileFills: fillsFile(), bands })
      const laid = await lay(context, false)
      const [request] = requests
      expect([
        requests.length,
        request?.tiles?.length,
        request?.readyTiles?.blocks.length,
        request?.regions.every((region) => region.rings.length === 0),
        request?.band,
        request?.bakedBands,
        bands.mock.calls.length,
        [laid.rest, laid.staleFiles],
      ]).toEqual([1, 16, 16, true, null, undefined, 0, [null, false]])
    })

    it('lays the tiles in frame first from the file, the others after', async () => {
      const { context, requests, timed } = world({
        tileFills: fillsFile(),
        frame: () => NORTH_WEST,
      })
      const laid = await lay(context, true)
      await laid.rest
      expect([
        requests.map((request) => request.tiles?.length),
        requests[0]?.tiles,
        requests.every((request) => request.readyTiles !== undefined),
        timed.map((name) => name.split(' ').at(-1)),
        laid.staleFiles,
      ]).toEqual([[4, 12], [0, 1, 4, 5], true, ['cut', 'rest'], false])
    })
  })

  describe('managed errors', () => {
    it('cuts as before and tells the reader when the file is missing, or written for another state of the map', async () => {
      const stale = await Promise.all(
        [{ kind: 'stale', why: 'missing' } as const, fillsFile('another key')].map(async (read) => {
          const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
          const { context, requests } = world({ tileFills: read })
          const laid = await lay(context, false)
          warn.mockRestore()
          return [requests[0]?.readyTiles, requests[0]?.band !== null, laid.staleFiles]
        })
      )
      expect(stale).toEqual([
        [undefined, true, true],
        [undefined, true, true],
      ])
    })

    it('cuts the tiles out of frame, says it and tells the reader when the build’s cannot be laid', async () => {
      const error = vi.spyOn(console, 'error').mockImplementation(() => undefined)
      const { context, requests, told } = world({
        tileFills: fillsFile(),
        frame: () => NORTH_WEST,
        failReadyRest: true,
      })
      const laid = await lay(context, true)
      await laid.rest
      const said = error.mock.calls.length
      error.mockRestore()
      expect([
        requests.map((request) => [request.tiles?.length, request.readyTiles !== undefined]),
        requests[2]?.band !== null,
        told,
        said,
      ]).toEqual([
        [
          [4, true],
          [12, true],
          [12, false],
        ],
        true,
        [AUTHORED_YEAR.year],
        1,
      ])
    })

    it('cuts instead, says it and tells the reader when the ready tiles cannot be laid', async () => {
      const error = vi.spyOn(console, 'error').mockImplementation(() => undefined)
      const { context, requests } = world({ tileFills: fillsFile(), failReady: true })
      const laid = await lay(context, false)
      const said = error.mock.calls.length
      error.mockRestore()
      expect([
        requests.map((request) => request.readyTiles !== undefined),
        laid.staleFiles,
        said,
      ]).toEqual([[true, false], true, 1])
    })
  })

  // L2: the two lots above are the variants. L4: N/A — a failure of the cut itself is the year's, tested above this
  // block. L5: N/A — the tiles' edges are the format's (`bakedTileFills.test`).
})
