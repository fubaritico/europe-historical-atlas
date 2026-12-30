// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { CONTENT_FORMAT_VERSION } from '@europe-historical-atlas/core/data/contentFormat'
import { createHeightmap } from '@europe-historical-atlas/core/data/heightmap'
import { createElevationLandMask } from '@europe-historical-atlas/core/data/landMask'
import { projectRegions } from '@europe-historical-atlas/core/data/regionSource'
import { toRegionPayload } from '@europe-historical-atlas/core/data/toRegionPayload'
import * as yearOverlapsModule from '@europe-historical-atlas/core/data/yearOverlaps'
import {
  BAKED_OVERLAPS_VERSION,
  overlapsKey,
} from '@europe-historical-atlas/core/pipeline/bakedOverlaps'
import * as settleYearModule from '@europe-historical-atlas/core/pipeline/settleYear'
import * as patchModule from '@europe-historical-atlas/core/pipeline/tribePatches'

import { TileLoadError } from '../scene/political/imageTiles/tileFetcher'

import { missingTilesMessage } from './imageTilesSource'
import { STARTUP_SLICES } from './startupBar'
import { stubNameFace } from './testing/nameFaceStubs'
import {
  DEM,
  FR,
  MASK,
  SEED_TILE,
  asMock,
  build,
  deferred,
  fakeAssets,
  firstCall,
  flush,
  shelvingLayers,
  tilesMeta,
} from './testing/pipelineStubs'
import { AUTHORED_FILES, AUTHORED_YEAR, META, TRIBE_YEAR, YEAR } from './testing/yearFixtures'
import * as yearBordersModule from './yearBorders'

import type { MapLayers } from '../scene/layers/mapLayers'
import type { MeasuredTribes } from '../scene/political/tribes/mapTribeLayer'
import type { RegionSet } from '@europe-historical-atlas/core/data/regionSource'
import type { RiverSet } from '@europe-historical-atlas/core/data/riverSource'
import type { BakedOverlaps } from '@europe-historical-atlas/core/pipeline/bakedOverlaps'
import type { SettledYear } from '@europe-historical-atlas/core/pipeline/settleYear'

beforeEach(() => {
  vi.spyOn(console, 'warn').mockImplementation(() => undefined)
  vi.spyOn(console, 'error').mockImplementation(() => undefined)
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

// Stage one bakes the bare terrain; the year's bake is compared with it. Tinted twice, the colour
// would show the grid's staircase under the exact fill.
const pixels = (call: unknown[] | undefined): Uint8Array =>
  (call?.[0] as { image: { data: Uint8Array } }).image.data

/**
 * The authored year of the fixtures, under another year — a year whose prepared file its step reads.
 * @param year - the year
 * @returns it, read as the atlas reads it
 */
function authoredAt(year: number): RegionSet {
  const files = { ...AUTHORED_FILES, year }
  return {
    ...projectRegions(toRegionPayload(files, META.bbox)),
    authored: { year: files, bbox: META.bbox },
  }
}

/**
 * A pipeline whose year's territories wait, and whose prepared file counts its reads.
 * @returns the pipeline, the wait on the territories, and the reads of the prepared file
 */
function waitingTerritories(): {
  pipeline: ReturnType<typeof build>['pipeline']
  dev: ReturnType<typeof build>['dev']
  territories: ReturnType<typeof deferred<RegionSet>>
  ready: ReturnType<typeof vi.fn>
} {
  const territories = deferred<RegionSet>()
  let first = true
  const ready = vi.fn(() => Promise.resolve({ kind: 'computed' as const }))
  const { pipeline, dev } = build({
    assets: fakeAssets({
      // The startup's year comes at once; the next waits, so what starts beside it can be seen.
      regions: {
        load: () => {
          if (!first) return territories.promise
          first = false
          return Promise.resolve(AUTHORED_YEAR)
        },
      },
      readyYear: { load: ready },
    }),
  })
  return { pipeline, dev, territories, ready }
}

describe('createMapPipeline', () => {
  describe('happy path', () => {
    it('brings the terrain up before the countries', async () => {
      const { deps, pipeline } = build()
      await pipeline.start()
      // Stage one is the terrain; stage two paints the countries in. The relief must never be built
      // before its texture, or it shows as bare material colour — the flash this sequencing removes.
      const texture = asMock(deps.layers.setTexture).mock.invocationCallOrder[0] ?? Infinity
      const relief = asMock(deps.layers.rebuildRelief).mock.invocationCallOrder[0] ?? 0
      expect(texture).toBeLessThan(relief)
    })

    // ATLAS-618: the year the address opens on is the one drawn.
    it('draws the year it is given to open, once it is known — after the relief if need be', async () => {
      const { deps, dev, pipeline } = build()
      dev.political.year = 1100
      // Known only after the relief is laid: a startup that does not wait for it would draw 1100.
      const opening = new Promise<number>((done) => {
        setTimeout(() => {
          dev.political.year = 1400
          done(1400)
        }, 20)
      })
      await pipeline.start(opening)
      expect(deps.sources.askedYear).toBe(1400)
    })

    it('settles the loaded sources', async () => {
      const { deps, pipeline } = build()
      await pipeline.start()
      expect(deps.sources.heightmap).toBe(DEM)
      expect(deps.sources.landMask).toBe(MASK)
      expect(deps.sources.reliefSource).not.toBeNull()
    })

    // ATLAS-333, the dev, 2026-11-08: the loading screen stays until the first map is wholly laid.
    it('takes the loading screen down once, after the year, its names and the events are laid', async () => {
      const { deps, pipeline } = build()
      await pipeline.start()
      expect(asMock(deps.ui.dismissLoadingScreen)).toHaveBeenCalledTimes(1)
      expect(Math.max(...asMock(deps.layers.rebuildEvents).mock.invocationCallOrder)).toBeLessThan(
        firstCall(deps.ui.dismissLoadingScreen)
      )
      expect(firstCall(deps.layers.rebuildRelief)).toBeLessThan(
        firstCall(deps.ui.dismissLoadingScreen)
      )
    })
  })

  describe('variants', () => {
    it('draws the borders of the year it computed', async () => {
      const { deps, pipeline } = build()
      await pipeline.start()
      expect(deps.sources.regionSet).toBe(YEAR)
      expect(deps.sources.derivedBorders).not.toBeNull()
      expect(asMock(deps.layers.rebuildBorders)).toHaveBeenCalled()
    })

    it('bakes twice, which is what two deliberate stages cost', async () => {
      // Stated rather than hidden: the terrain is baked, then baked again with the political tint
      // composited in. The waste that was removed is the third bake, not this one.
      const { deps, pipeline } = build()
      await pipeline.start()
      expect(asMock(deps.layers.setTexture)).toHaveBeenCalledTimes(2)
    })

    it('stands the events once the countries are drawn, never before', async () => {
      const { deps, pipeline } = build()
      await pipeline.start()
      await flush()
      const fills = asMock(deps.layers.rebuildFills).mock.invocationCallOrder
      const events = asMock(deps.layers.rebuildEvents).mock.invocationCallOrder
      expect(deps.sources.mapDrawn).toBe(true)
      expect(Math.max(...events)).toBeGreaterThan(Math.max(...fills))
    })

    // ATLAS-333, the dev, 2026-11-08: one bar on the loading screen, from the first byte to the first map wholly laid.
    it('keeps one bar open from the relief to the events, closed before the loading screen goes', async () => {
      const { deps, pipeline } = build()
      await pipeline.start()
      const ended = Math.min(...asMock(deps.ui.progress.end).mock.invocationCallOrder)
      expect(asMock(deps.ui.progress.begin)).toHaveBeenCalledTimes(1)
      expect(asMock(deps.ui.progress.begin)).toHaveBeenCalledWith(FR('phaseTerrain'))
      expect(firstCall(deps.ui.progress.begin)).toBeLessThan(firstCall(deps.layers.setTexture))
      expect(Math.max(...asMock(deps.layers.rebuildEvents).mock.invocationCallOrder)).toBeLessThan(
        ended
      )
      expect(ended).toBeLessThan(firstCall(deps.ui.dismissLoadingScreen))
    })

    it('tells every step of an authored year’s opening in turn, the bar never going back', async () => {
      stubNameFace()
      const { deps, pipeline } = build({
        assets: fakeAssets({ regions: { load: () => Promise.resolve(AUTHORED_YEAR) } }),
      })
      await pipeline.start()
      const calls = asMock(deps.ui.progress.report).mock.calls as [number, string][]
      const steps = calls.map(([, label]) => label).filter((label, i, all) => label !== all[i - 1])
      expect(steps).toEqual([
        FR('phaseTerrain'),
        FR('phaseBake'),
        FR('phaseRelief'),
        FR('loadingYear', { year: '1100' }),
        FR('phaseOverlaps'),
        FR('phaseBorders'),
        FR('phaseNames'),
        FR('phaseEvents'),
      ])
      const fractions = calls.map(([fraction]) => fraction)
      expect(fractions).toEqual([...fractions].sort((a, b) => a - b))
      expect(fractions.at(-1)).toBe(1)
    })

    it('paints the relief’s step and the borders’ before each holds the page', async () => {
      const { deps, pipeline } = build({
        assets: fakeAssets({ regions: { load: () => Promise.resolve(AUTHORED_YEAR) } }),
      })
      await pipeline.start()
      const paints = asMock(deps.afterPaint).mock.invocationCallOrder
      const told = (label: string): number =>
        asMock(deps.ui.progress.report).mock.invocationCallOrder[
          (asMock(deps.ui.progress.report).mock.calls as [number, string][]).findIndex(
            ([, said]) => said === label
          )
        ] ?? Infinity
      const paintedAfter = (order: number): number =>
        paints.find((paint) => paint > order) ?? Infinity
      expect(paintedAfter(told(FR('phaseRelief')))).toBeLessThan(
        firstCall(deps.layers.rebuildRelief)
      )
      expect(paintedAfter(told(FR('phaseBorders')))).toBeLessThan(
        firstCall(deps.layers.rebuildFills)
      )
    })

    it('waits for the events before the loading screen goes', async () => {
      const content = deferred<{ version: number; events: []; cities: [] }>()
      const { deps, pipeline } = build({
        assets: fakeAssets({ content: { load: () => content.promise } }),
      })
      const started = pipeline.start()
      // Once the bar tells the names, the year is in: the names wait for the content's file too, whose territories
      // name the countries (ATLAS-448) — so the content is awaited from there.
      await vi.waitFor(() => {
        expect(asMock(deps.ui.progress.report)).toHaveBeenCalledWith(
          expect.any(Number),
          FR('phaseNames')
        )
      })
      await flush()
      expect(asMock(deps.ui.dismissLoadingScreen)).not.toHaveBeenCalled()
      content.resolve({ version: CONTENT_FORMAT_VERSION, events: [], cities: [] })
      await started
      expect(asMock(deps.ui.dismissLoadingScreen)).toHaveBeenCalledTimes(1)
    })

    it('places the year’s names before the loading screen goes', async () => {
      stubNameFace()
      const { deps, pipeline } = build({
        assets: fakeAssets({ regions: { load: () => Promise.resolve(AUTHORED_YEAR) } }),
      })
      await pipeline.start()
      // The names laid on the map: their layer rebuilt once taken off, once placed — both before the loading screen goes.
      const names = asMock(deps.layers.rebuildNames).mock.invocationCallOrder
      expect([deps.sources.yearNames === null, names.length]).toEqual([false, 2])
      expect(Math.max(...names)).toBeLessThan(firstCall(deps.ui.dismissLoadingScreen))
    })

    it('pins the events of the year drawn once a change of year has landed', async () => {
      const { deps, pipeline } = build()
      await pipeline.start()
      asMock(deps.layers.rebuildEvents).mockClear()
      deps.dev.political.year = 1200
      await pipeline.rebuildPolitical()
      expect([deps.sources.askedYear, asMock(deps.layers.rebuildEvents).mock.calls.length]).toEqual(
        [1200, 1]
      )
    })

    it('draws a year changed later under its own bar, the loading screen long gone and not brought back', async () => {
      const { deps, pipeline } = build()
      await pipeline.start()
      await pipeline.rebuildPolitical()
      expect(asMock(deps.ui.progress.begin)).toHaveBeenLastCalledWith(
        FR('loadingYear', { year: '1100' })
      )
      expect(asMock(deps.ui.dismissLoadingScreen)).toHaveBeenCalledTimes(1)
    })

    it('draws the rivers when they land', async () => {
      const { deps, pipeline } = build()
      await pipeline.start()
      expect(asMock(deps.layers.rebuildRivers)).toHaveBeenCalled()
    })

    it('re-traces the borders without refetching the year', async () => {
      const { deps, pipeline } = build()
      await pipeline.start()
      const before = deps.sources.derivedBorders
      await pipeline.rebuildBorderGeometry()
      expect(deps.sources.derivedBorders).not.toBe(before)
      expect(asMock(deps.layers.rebuildBorders)).toHaveBeenCalledTimes(2)
    })

    it('draws an authored year’s borders from its anchors, with their patterns', async () => {
      const { deps, pipeline } = build({
        assets: fakeAssets({ regions: { load: () => Promise.resolve(AUTHORED_YEAR) } }),
      })
      await pipeline.start()
      expect(deps.sources.derivedBorders?.between.map((group) => group.pair)).toEqual([[0, 0]])
      expect(deps.sources.borderPatterns?.get('0:0')).toBe('solid')
    })

    it('bakes an authored year bare when the fills carry its colour, tinted when they do not', async () => {
      // A finer grid than the suite's default, so the authored territories cover cells and a tint shows.
      const exact = build({
        assets: fakeAssets({ regions: { load: () => Promise.resolve(AUTHORED_YEAR) } }),
      })
      exact.dev.political.rasterScale = 4
      await exact.pipeline.start()
      const exactCalls = asMock(exact.deps.layers.setTexture).mock.calls
      expect(pixels(exactCalls.at(-1))).toEqual(pixels(exactCalls[0]))
      expect(asMock(exact.deps.layers.rebuildFills)).toHaveBeenCalled()

      const grid = build({
        assets: fakeAssets({ regions: { load: () => Promise.resolve(AUTHORED_YEAR) } }),
      })
      grid.dev.political.exactFills = false
      grid.dev.political.rasterScale = 4
      await grid.pipeline.start()
      const gridCalls = asMock(grid.deps.layers.setTexture).mock.calls
      expect(pixels(gridCalls.at(-1))).not.toEqual(pixels(gridCalls[0]))
    })

    // ATLAS-333, the dev, 2026-11-08: a year left is set aside, and comes back without being built again.
    it('puts 1100 back from the years set aside on a return from 1200, fetching and building nothing', async () => {
      const loads: number[] = []
      const { deps, dev, pipeline } = build({
        assets: fakeAssets({
          regions: {
            load: (year: number) => {
              loads.push(year)
              return Promise.resolve({ ...AUTHORED_YEAR, year })
            },
          },
        }),
      })
      shelvingLayers(deps.layers, deps.sources)
      await pipeline.start()
      dev.political.year = 1200
      await pipeline.rebuildPolitical()
      expect(asMock(deps.layers.shelveYear)).toHaveBeenCalledWith(1100)
      const eventsBefore = asMock(deps.layers.rebuildEvents).mock.calls.length

      // The layers pin the events of a year left before they landed, for the year asked: it is the one asked by then.
      const askedOnReturn: (number | null)[] = []
      const restore = asMock(deps.layers.restoreYear).getMockImplementation() as
        MapLayers['restoreYear'] | undefined
      if (restore === undefined) throw new Error('test: the shelf is not wired')
      asMock(deps.layers.restoreYear).mockImplementation((year: number) => {
        askedOnReturn.push(deps.sources.askedYear)
        return restore(year)
      })
      dev.political.year = 1100
      await pipeline.rebuildPolitical()
      expect(loads).toEqual([1100, 1200])
      expect(asMock(deps.layers.restoreYear)).toHaveBeenCalledWith(1100)
      expect(askedOnReturn).toEqual([1100])
      // Its events came back with it (66 ms to pin again, measured 2026-11-08).
      expect(asMock(deps.layers.rebuildEvents).mock.calls).toHaveLength(eventsBefore)
      expect(asMock(deps.layers.rebuildFills)).toHaveBeenCalledTimes(2)
      expect(deps.sources.askedYear).toBe(1100)
      expect(deps.sources.regionSet?.year).toBe(1100)
    })

    it('builds a year never set aside, and sets the one on screen aside only once the new one is ready', async () => {
      const second = deferred<RegionSet>()
      let year: Promise<RegionSet> = Promise.resolve(AUTHORED_YEAR)
      const { deps, dev, pipeline } = build({
        assets: fakeAssets({ regions: { load: () => year } }),
      })
      shelvingLayers(deps.layers, deps.sources)
      await pipeline.start()
      year = second.promise
      dev.political.year = 1200
      const change = pipeline.rebuildPolitical()
      await flush()
      expect(asMock(deps.layers.shelveYear)).not.toHaveBeenCalled()
      second.resolve({ ...AUTHORED_YEAR, year: 1200 })
      await change
      expect(asMock(deps.layers.shelveYear)).toHaveBeenCalledWith(1100)
      expect(deps.sources.regionSet?.year).toBe(1200)
    })

    // ATLAS-641: the reader changes the date again while a map loads — the overtaken change leaves the bar and the
    // screen to the newer one.
    it('leaves the bar open to the newer change, and says an overtaken failure in the console only', async () => {
      let failFirst: (error: Error) => void = () => undefined
      const first = new Promise<RegionSet>((_resolve, reject) => {
        failFirst = reject
      })
      const second = deferred<RegionSet>()
      const loads: Record<number, Promise<RegionSet>> = {
        1100: Promise.resolve(AUTHORED_YEAR),
        1200: first,
        1300: second.promise,
      }
      const { deps, dev, pipeline } = build({
        assets: fakeAssets({ regions: { load: (year: number) => loads[year] ?? second.promise } }),
      })
      shelvingLayers(deps.layers, deps.sources)
      await pipeline.start()
      const error = vi.spyOn(console, 'error').mockImplementation(() => undefined)
      const ends = asMock(deps.ui.progress.end).mock.calls.length
      const told = asMock(deps.ui.reportAssetFailure).mock.calls.length
      dev.political.year = 1200
      const older = pipeline.rebuildPolitical()
      dev.political.year = 1300
      const newer = pipeline.rebuildPolitical()
      failFirst(new Error('offline'))
      await older
      expect(asMock(deps.ui.progress.end).mock.calls.length).toBe(ends)
      expect(asMock(deps.ui.reportAssetFailure).mock.calls.length).toBe(told)
      expect(error.mock.calls.map(([message]) => String(message))).toContain(
        '[atlas] the map of 1200 failed after a newer one was asked — said when it is asked again.'
      )
      second.resolve({ ...AUTHORED_YEAR, year: 1300 })
      await newer
      expect(asMock(deps.ui.progress.end).mock.calls.length).toBe(ends + 1)
      expect(deps.sources.regionSet?.year).toBe(1300)
    })

    it('lays nothing of a change given up, and closes its bar', async () => {
      const later = deferred<RegionSet>()
      let year: Promise<RegionSet> = Promise.resolve(AUTHORED_YEAR)
      const { deps, dev, pipeline } = build({
        assets: fakeAssets({ regions: { load: () => year } }),
      })
      shelvingLayers(deps.layers, deps.sources)
      await pipeline.start()
      year = later.promise
      dev.political.year = 1200
      const change = pipeline.rebuildPolitical()
      const ends = asMock(deps.ui.progress.end).mock.calls.length
      pipeline.cancelPolitical()
      expect(asMock(deps.ui.progress.end).mock.calls.length).toBe(ends + 1)
      later.resolve({ ...AUTHORED_YEAR, year: 1200 })
      await change
      expect(asMock(deps.layers.shelveYear)).not.toHaveBeenCalled()
      expect(deps.sources.regionSet).toBe(AUTHORED_YEAR)
    })

    it('leaves the year on screen in place when the next one fails to load', async () => {
      let year: Promise<RegionSet> = Promise.resolve(AUTHORED_YEAR)
      const { deps, dev, pipeline } = build({
        assets: fakeAssets({ regions: { load: () => year } }),
      })
      shelvingLayers(deps.layers, deps.sources)
      await pipeline.start()
      year = Promise.reject(new Error('offline'))
      dev.political.year = 1200
      await pipeline.rebuildPolitical()
      expect(asMock(deps.layers.shelveYear)).not.toHaveBeenCalled()
      expect(deps.sources.regionSet).toBe(AUTHORED_YEAR)
    })

    // Reviews QUAL-001, ARCH-001: a year set aside before the bake, and the bake failing, left the shelf a hollow year.
    it('sets nothing aside when the bake of the next year fails, the year on screen left whole', async () => {
      let year: RegionSet = AUTHORED_YEAR
      const { deps, dev, pipeline } = build({
        assets: fakeAssets({ regions: { load: () => Promise.resolve(year) } }),
      })
      shelvingLayers(deps.layers, deps.sources)
      // Drawn through the grid, its texture tinted; then the exact fills switched back on, with no redraw: the next
      // year must bake the bare terrain again.
      dev.political.exactFills = false
      await pipeline.start()
      dev.political.exactFills = true
      asMock(deps.layers.setTexture).mockImplementation(() => {
        throw new Error('the GPU said no')
      })
      year = { ...AUTHORED_YEAR, year: 1200 }
      dev.political.year = 1200
      await pipeline.rebuildPolitical()
      expect(asMock(deps.layers.shelveYear)).not.toHaveBeenCalled()
      expect(deps.sources.regionSet).toBe(AUTHORED_YEAR)
      expect(deps.sources.askedYear).toBe(1100)
    })

    // The dev, 2026-12-14: a map without its image tiles is not shown — the year fails, the one on screen left whole.
    it('sets nothing aside and hands no tiles when the next year has none, the year on screen left whole', async () => {
      let year: RegionSet = AUTHORED_YEAR
      let painted = true
      const { deps, dev, pipeline } = build({
        assets: fakeAssets({
          regions: { load: () => Promise.resolve(year) },
          imageTiles: {
            meta: () =>
              painted
                ? Promise.resolve(tilesMeta(overlapsKey(AUTHORED_FILES)))
                : Promise.reject(new Error(missingTilesMessage(1200))),
            tile: () => Promise.resolve(SEED_TILE),
          },
        }),
      })
      shelvingLayers(deps.layers, deps.sources)
      await pipeline.start()
      const primed = asMock(deps.layers.primeTileSeed).mock.calls.length
      painted = false
      year = { ...AUTHORED_YEAR, year: 1200 }
      dev.political.year = 1200
      await pipeline.rebuildPolitical()
      expect(asMock(deps.layers.shelveYear)).not.toHaveBeenCalled()
      expect(asMock(deps.layers.primeTileSeed).mock.calls).toHaveLength(primed)
      expect(deps.sources.regionSet).toBe(AUTHORED_YEAR)
      const [, error] = asMock(deps.ui.reportAssetFailure).mock.calls.at(-1) as [string, Error]
      expect(error.message).toContain('pnpm bake:year 1200')
    })

    // Copilot's review of PR #5: a change given up while its tiles are prepared, or just before it is laid, lays none of
    // them — and closes their decoded pictures, which no layer will own.
    it.each(['while it is prepared', 'just before it is laid'])(
      'closes the farthest tiles of a change given up %s',
      async (when) => {
        // 1100 opens normally; 1200's tiles' description is held back, and its farthest tile is a picture we can watch
        // being closed.
        const tilesAsked = deferred<ReturnType<typeof tilesMeta>>()
        const close = vi.fn()
        const picture = { close } as unknown as ImageBitmap
        let year: RegionSet = AUTHORED_YEAR
        let later = false
        const { deps, dev, pipeline } = build({
          assets: fakeAssets({
            regions: { load: () => Promise.resolve(year) },
            imageTiles: {
              meta: () =>
                later
                  ? tilesAsked.promise
                  : Promise.resolve(tilesMeta(overlapsKey(AUTHORED_FILES))),
              tile: () => Promise.resolve(later ? picture : SEED_TILE),
            },
          }),
        })
        shelvingLayers(deps.layers, deps.sources)
        await pipeline.start()
        const primed = asMock(deps.layers.primeTileSeed).mock.calls.length
        later = true
        year = { ...AUTHORED_YEAR, year: 1200 }
        dev.political.year = 1200
        // For the second case, the wait for a painted frame before the year is laid is held back too.
        const painted = deferred<undefined>()
        if (when === 'just before it is laid')
          asMock(deps.afterPaint).mockImplementationOnce(() => painted.promise)
        const change = pipeline.rebuildPolitical()
        // The year read, its tiles' description asked: the preparation is under way.
        await flush()
        // First case: the reader goes back now, while 1200 is prepared.
        if (when === 'while it is prepared') pipeline.cancelPolitical()
        // The description comes, the farthest tile is decoded.
        tilesAsked.resolve(tilesMeta(overlapsKey(AUTHORED_FILES)))
        await flush()
        // Second case: the reader goes back once all is prepared, just before 1200 would be laid.
        if (when === 'just before it is laid') {
          pipeline.cancelPolitical()
          painted.resolve(undefined)
        }
        await change
        // Either way: the decoded tile is closed, no tile is handed to the map, and 1100 is still the map on screen.
        expect(close).toHaveBeenCalledTimes(1)
        expect(asMock(deps.layers.primeTileSeed).mock.calls).toHaveLength(primed)
        expect(deps.sources.regionSet).toBe(AUTHORED_YEAR)
      }
    )

    // Copilot's review of PR #7: a change joins 1200's compute ahead, then is given up before the compute ends — the
    // cut it took from the register is its own, so its decoded pictures are closed, never left to no one.
    it('closes the farthest tiles of a compute ahead that a change joined, then gave up', async () => {
      const close = vi.fn()
      const picture = { close } as unknown as ImageBitmap
      const read = deferred<RegionSet>()
      let later = false
      const { deps, dev, pipeline } = build({
        assets: fakeAssets({
          regions: { load: () => (later ? read.promise : Promise.resolve(AUTHORED_YEAR)) },
          imageTiles: {
            meta: () => Promise.resolve(tilesMeta(overlapsKey(AUTHORED_FILES))),
            tile: () => Promise.resolve(later ? picture : SEED_TILE),
          },
        }),
      })
      shelvingLayers(deps.layers, deps.sources)
      await pipeline.start()
      const primed = asMock(deps.layers.primeTileSeed).mock.calls.length
      later = true
      pipeline.computeAhead(1200)
      await flush()
      // The reader asks for 1200, which joins the compute in flight, then goes back before it ends.
      dev.political.year = 1200
      const change = pipeline.rebuildPolitical()
      await flush()
      pipeline.cancelPolitical()
      read.resolve({ ...AUTHORED_YEAR, year: 1200 })
      await change
      await flush()
      expect([
        close.mock.calls.length,
        asMock(deps.layers.primeTileSeed).mock.calls.length,
      ]).toEqual([1, primed])
    })

    // The dev, 2026-12-14: tiles painted from another state of the map are not this map's — refused, the command named.
    it('fails the year, naming the command, when its tiles were painted from another state of the map', async () => {
      const { deps, pipeline } = build({
        assets: fakeAssets({
          regions: { load: () => Promise.resolve(AUTHORED_YEAR) },
          imageTiles: {
            meta: () => Promise.resolve(tilesMeta('an older map')),
            tile: () => Promise.resolve(SEED_TILE),
          },
        }),
      })
      await pipeline.start()
      expect(asMock(deps.layers.primeTileSeed)).not.toHaveBeenCalled()
      const [asset, error] = asMock(deps.ui.reportAssetFailure).mock.calls[0] as [string, Error]
      expect([asset, error.message]).toEqual(['regions', missingTilesMessage(1100)])
    })

    // A tile of the farthest tier that does not come is the year's failure: never a year shown without its countries.
    it('fails the year when one of its farthest tiles does not come', async () => {
      const { deps, pipeline } = build({
        assets: fakeAssets({
          regions: { load: () => Promise.resolve(AUTHORED_YEAR) },
          imageTiles: {
            meta: () => Promise.resolve(tilesMeta(overlapsKey(AUTHORED_FILES))),
            tile: () => Promise.reject(new TileLoadError('network', 'cut off')),
          },
        }),
      })
      await pipeline.start()
      expect(asMock(deps.layers.rebuildFills)).not.toHaveBeenCalled()
      expect(asMock(deps.ui.reportAssetFailure)).toHaveBeenCalledWith(
        'regions',
        expect.any(TileLoadError)
      )
    })

    // The year's tiles reach the map before its fills are built, its farthest tiles with them.
    it('hands the map the year’s tiles and its farthest tiles, before its fills are built', async () => {
      const { deps, pipeline } = build({
        assets: fakeAssets({ regions: { load: () => Promise.resolve(AUTHORED_YEAR) } }),
      })
      await pipeline.start()
      const [seed] = asMock(deps.layers.primeTileSeed).mock.calls[0] as [
        { meta: unknown; tiles: ReadonlyMap<string, unknown> },
      ]
      expect(seed.meta).toBe(deps.sources.imageTiles)
      expect([...seed.tiles]).toEqual([['0/0/0', SEED_TILE]])
      expect(firstCall(deps.layers.primeTileSeed)).toBeLessThan(firstCall(deps.layers.rebuildFills))
    })

    // ATLAS-399, review QUAL-001: the build's file read on the page reaches the settling, which takes it under the key.
    it('hands the build’s overlaps of the year to the settling, which takes them rather than computing', async () => {
      const authored = AUTHORED_YEAR.authored
      if (authored === undefined) throw new Error('test: the fixture is not authored')
      const baked: BakedOverlaps = {
        version: BAKED_OVERLAPS_VERSION,
        key: overlapsKey(authored.year),
        overlaps: { pieces: [], refused: [] },
      }
      const settle = vi.spyOn(settleYearModule, 'settleAuthoredYear')
      const computed = vi.spyOn(yearOverlapsModule, 'yearOverlaps')
      const { pipeline } = build({
        assets: fakeAssets({
          regions: { load: () => Promise.resolve(AUTHORED_YEAR) },
          bakedOverlaps: { load: () => Promise.resolve(baked) },
        }),
      })
      await pipeline.start()
      expect([
        settle.mock.calls[0]?.[0].baked,
        (settle.mock.results[0]?.value as SettledYear | undefined)?.overlapsFrom,
        computed.mock.calls.length,
      ]).toEqual([baked, 'build', 0])
    })

    it('measures each step of a change to an authored year, and only the return on a year set aside', async () => {
      const names: string[] = []
      let now = 0
      const { deps, dev, pipeline } = build({
        assets: fakeAssets({
          regions: { load: (year: number) => Promise.resolve({ ...AUTHORED_YEAR, year }) },
        }),
        clock: { now: () => (now += 1), measure: (name: string) => names.push(name) },
      })
      shelvingLayers(deps.layers, deps.sources)
      await pipeline.start()
      dev.political.year = 1200
      names.length = 0
      await pipeline.rebuildPolitical()
      expect(names).toEqual(
        expect.arrayContaining(
          ['fetch', 'prepare', 'settle', 'fills', 'borders', 'total'].map(
            (step) => `atlas year 1200 ${step}`
          )
        )
      )
      dev.political.year = 1100
      names.length = 0
      await pipeline.rebuildPolitical()
      expect(names.filter((name) => !name.endsWith('names'))).toEqual([
        'atlas year 1100 restore',
        'atlas year 1100 total',
      ])
    })

    // ATLAS-333: 559 ms of the main thread for 1100's four tribes, measured in the worker instead.
    it('hands the layers a year’s tribes measured by the compute, after its sources are settled', async () => {
      const { deps, pipeline } = build({
        assets: fakeAssets({ regions: { load: () => Promise.resolve(TRIBE_YEAR) } }),
      })
      await pipeline.start()
      const [grid, measured] = asMock(deps.layers.primeTribeCut).mock.calls[0] as [
        { segX: number },
        MeasuredTribes,
      ]
      expect(grid.segX).toBe(deps.dev.relief.segments)
      expect(measured.patches).toHaveLength(deps.sources.tribes.length)
      expect(firstCall(deps.layers.primeTribeCut)).toBeLessThan(firstCall(deps.layers.rebuildFills))
    })

    // Review R2: the tribes' mode lays the fills again, not the year — so it can move while the year is measured.
    it('hands the tribes over with the spill read before the measure, not the one of when they land', async () => {
      const { deps, dev, pipeline } = build({
        assets: fakeAssets({ regions: { load: () => Promise.resolve(TRIBE_YEAR) } }),
      })
      dev.tribes.mode = 'outset'
      const real = patchModule.tribePatches
      vi.spyOn(patchModule, 'tribePatches').mockImplementation((...args) => {
        dev.tribes.mode = 'band'
        return real(...args)
      })
      await pipeline.start()
      const [, measured] = asMock(deps.layers.primeTribeCut).mock.calls[0] as [
        unknown,
        MeasuredTribes,
      ]
      expect(measured.settings.spill).toBe(true)
    })

    it('measures no tribe for a year with none', async () => {
      const { deps, pipeline } = build({
        assets: fakeAssets({ regions: { load: () => Promise.resolve(AUTHORED_YEAR) } }),
      })
      await pipeline.start()
      expect(asMock(deps.layers.primeTribeCut)).not.toHaveBeenCalled()
    })

    it('reads no tiles for a year the texture carries', async () => {
      const { deps, pipeline } = build()
      await pipeline.start()
      expect(asMock(deps.layers.primeTileSeed)).not.toHaveBeenCalled()
    })

    it('sets nothing aside when the same year is drawn again', async () => {
      const { deps, pipeline } = build({
        assets: fakeAssets({ regions: { load: () => Promise.resolve(AUTHORED_YEAR) } }),
      })
      shelvingLayers(deps.layers, deps.sources)
      await pipeline.start()
      await pipeline.rebuildPolitical()
      expect(asMock(deps.layers.shelveYear)).not.toHaveBeenCalled()
      expect(asMock(deps.layers.restoreYear)).not.toHaveBeenCalled()
    })

    it('sets aside no year the texture carries: a payload year is built again on a return', async () => {
      let year: RegionSet = YEAR
      const { deps, dev, pipeline } = build({
        assets: fakeAssets({ regions: { load: () => Promise.resolve(year) } }),
      })
      shelvingLayers(deps.layers, deps.sources)
      await pipeline.start()
      year = { ...AUTHORED_YEAR, year: 1200 }
      dev.political.year = 1200
      await pipeline.rebuildPolitical()
      expect(asMock(deps.layers.shelveYear)).not.toHaveBeenCalled()
    })

    // ATLAS-333: the startup's bare terrain is the very texture an authored year's fills lie on.
    it('bakes an authored year once, at the startup, and never again on a change to another', async () => {
      const { deps, pipeline } = build({
        assets: fakeAssets({ regions: { load: () => Promise.resolve(AUTHORED_YEAR) } }),
      })
      await pipeline.start()
      expect(asMock(deps.layers.setTexture)).toHaveBeenCalledTimes(1)

      await pipeline.rebuildPolitical()
      expect(asMock(deps.layers.setTexture)).toHaveBeenCalledTimes(1)
      expect(asMock(deps.layers.rebuildFills)).toHaveBeenCalledTimes(2)
    })

    it('bakes the bare terrain again on a change from a tinted year to an authored one', async () => {
      let year: RegionSet = YEAR
      const { deps, pipeline } = build({
        assets: fakeAssets({ regions: { load: () => Promise.resolve(year) } }),
      })
      deps.dev.political.rasterScale = 4
      await pipeline.start()
      const calls = asMock(deps.layers.setTexture).mock.calls
      expect(pixels(calls.at(-1))).not.toEqual(pixels(calls[0]))

      year = AUTHORED_YEAR
      await pipeline.rebuildPolitical()
      expect(calls).toHaveLength(3)
      expect(pixels(calls.at(-1))).toEqual(pixels(calls[0]))
    })

    it('keeps the texture on a change to an authored year when the year before was baked untinted', async () => {
      let year: RegionSet = YEAR
      const { deps, pipeline } = build({
        assets: fakeAssets({ regions: { load: () => Promise.resolve(year) } }),
      })
      deps.dev.political.rasterScale = 4
      deps.dev.texture.politicalStrength = 0
      await pipeline.start()
      const calls = asMock(deps.layers.setTexture).mock.calls
      expect(pixels(calls.at(-1))).toEqual(pixels(calls[0]))

      year = AUTHORED_YEAR
      await pipeline.rebuildPolitical()
      expect(calls).toHaveLength(2)
    })

    it('tints an authored year in the colours the grid would have handed back', async () => {
      const exact = build({
        assets: fakeAssets({ regions: { load: () => Promise.resolve(AUTHORED_YEAR) } }),
      })
      await exact.pipeline.start()
      const grid = build({
        assets: fakeAssets({ regions: { load: () => Promise.resolve(AUTHORED_YEAR) } }),
      })
      grid.dev.political.exactFills = false
      await grid.pipeline.start()

      expect(exact.deps.sources.regionTints).toEqual(grid.deps.sources.regionTints)
      expect(exact.deps.sources.tintLevels).toEqual(grid.deps.sources.tintLevels)
    })

    it('leaves an authored year’s exact lines when asked to re-trace, and says so', async () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
      const { deps, pipeline } = build({
        assets: fakeAssets({ regions: { load: () => Promise.resolve(AUTHORED_YEAR) } }),
      })
      await pipeline.start()
      const exact = deps.sources.derivedBorders
      await pipeline.rebuildBorderGeometry()
      expect(deps.sources.derivedBorders).toBe(exact)
      expect(asMock(deps.layers.rebuildBorders)).toHaveBeenCalledTimes(1)
      expect(warn).toHaveBeenCalledWith(expect.stringContaining('authored year'))
    })

    it('captions the bar with the year it loads, in the reader’s language', async () => {
      const { deps, dev, pipeline } = build()
      dev.political.year = 1100
      await pipeline.start()
      expect(asMock(deps.ui.progress.report)).toHaveBeenCalledWith(
        expect.any(Number),
        FR('loadingYear', { year: '1100' })
      )
    })

    it('captions each compute phase as it runs', async () => {
      const { deps, pipeline } = build()
      await pipeline.start()
      expect(asMock(deps.ui.progress.report)).toHaveBeenCalledWith(
        expect.any(Number),
        FR('phaseRasterise')
      )
    })

    it('rounds the year to the century the dataset actually provides', async () => {
      const load = vi.fn(() => Promise.resolve(YEAR))
      const { dev, pipeline } = build({ assets: fakeAssets({ regions: { load } }) })
      dev.political.year = 1547
      await pipeline.rebuildPolitical()
      expect(load).not.toHaveBeenCalled() // no elevation yet
      await pipeline.start()
      expect(load).toHaveBeenCalledWith(1500)
    })
  })

  describe('managed errors', () => {
    // ATLAS-618: with no list of the maps there is no year to open — never a half-made map.
    it('keeps the loading screen over a manifest that failed, and draws no year', async () => {
      const { deps, pipeline } = build()
      await pipeline.start(Promise.reject(new Error('no manifest')))
      expect(asMock(deps.ui.reportAssetFailure)).toHaveBeenCalledWith(
        'yearRegistry',
        expect.anything()
      )
      expect(asMock(deps.ui.dismissLoadingScreen)).not.toHaveBeenCalled()
      expect(deps.sources.regionSet).toBeNull()
    })

    it('carries on without a mask, which is a degraded map rather than no map', async () => {
      const { deps, pipeline } = build({
        assets: fakeAssets({ landMask: { load: () => Promise.reject(new Error('404')) } }),
      })
      await pipeline.start()
      expect(asMock(deps.ui.reportAssetFailure)).toHaveBeenCalledWith('landMask', expect.anything())
      expect(deps.sources.landMask).toBeNull()
      expect(asMock(deps.layers.rebuildRelief)).toHaveBeenCalled()
    })

    it('refuses a mask cropped to a different part of the world', async () => {
      // Internally valid and completely wrong: every coastline would land somewhere it is not, with
      // nothing anywhere to say so.
      const elsewhere = createElevationLandMask(
        createHeightmap(
          { ...META, bbox: { west: 40, south: 0, east: 60, north: 20 } },
          new Int16Array(16)
        ),
        0
      )
      const { deps, pipeline } = build({
        assets: fakeAssets({ landMask: { load: () => Promise.resolve(elsewhere) } }),
      })
      await pipeline.start()
      expect(deps.sources.landMask).toBeNull()
      expect(asMock(deps.ui.reportAssetFailure)).toHaveBeenCalledWith('landMask', expect.anything())
    })

    it('tells the reader when a year cannot be fetched, and still ends the bar', async () => {
      const { deps, pipeline } = build({
        assets: fakeAssets({ regions: { load: () => Promise.reject(new Error('404')) } }),
      })
      await pipeline.start()
      expect(asMock(deps.ui.reportAssetFailure)).toHaveBeenCalledWith('regions', expect.anything())
      expect(asMock(deps.ui.progress.end)).toHaveBeenCalled()
      // A degraded failure: the loading screen goes on the relief, the failure told over it (review QUAL-002, ATLAS-333).
      expect(asMock(deps.ui.dismissLoadingScreen)).toHaveBeenCalledTimes(1)
    })

    it('still stands the events when the year cannot be fetched, under its failure', async () => {
      const { deps, pipeline } = build({
        assets: fakeAssets({ regions: { load: () => Promise.reject(new Error('404')) } }),
      })
      await pipeline.start()
      expect(deps.sources.mapDrawn).toBe(true)
      expect(asMock(deps.layers.rebuildEvents)).toHaveBeenCalled()
      expect(deps.sources.askedYear).toBe(1100)
    })

    // The dev, 2026-11-02: the events of 1100 were still shown on the map of 1200; and a change that fails must not
    // put 1200's events on 1100's map either (review QUAL-004).
    it('keeps the year of the map on screen for the events when a change of year fails', async () => {
      const load = vi.fn((year: number) =>
        year === 1100 ? Promise.resolve(YEAR) : Promise.reject(new Error('404'))
      )
      const { deps, pipeline } = build({ assets: fakeAssets({ regions: { load } }) })
      await pipeline.start()
      deps.dev.political.year = 1200
      await pipeline.rebuildPolitical()
      expect(deps.sources.askedYear).toBe(1100)
    })

    it('reports a missing relief as the blocking failure it is', async () => {
      const { deps, pipeline } = build({
        assets: fakeAssets({ heightmap: { load: () => Promise.reject(new Error('404')) } }),
      })
      await pipeline.start()
      expect(asMock(deps.ui.reportAssetFailure)).toHaveBeenCalledWith(
        'heightmap',
        expect.anything()
      )
      expect(asMock(deps.layers.rebuildRelief)).not.toHaveBeenCalled()
      // Nothing behind it: the loading screen stays under the message, the bar closed (review QUAL-002, ATLAS-333).
      expect(asMock(deps.ui.dismissLoadingScreen)).not.toHaveBeenCalled()
      expect(asMock(deps.ui.progress.end)).toHaveBeenCalled()
    })

    // ATLAS-333, review QUAL-001: which path settles a year.
    it('settles an authored year the fills paint in the compute, never on this thread', async () => {
      const onThisThread = vi.spyOn(yearBordersModule, 'settleYearBorders')
      const { deps, pipeline } = build({
        assets: fakeAssets({ regions: { load: () => Promise.resolve(AUTHORED_YEAR) } }),
      })
      await pipeline.start()
      expect(onThisThread).not.toHaveBeenCalled()
      expect(deps.sources.borderPatterns?.get('0:0')).toBe('solid')
    })

    it('settles an authored year drawn through the grid on this thread', async () => {
      const onThisThread = vi.spyOn(yearBordersModule, 'settleYearBorders')
      const { dev, pipeline } = build({
        assets: fakeAssets({ regions: { load: () => Promise.resolve(AUTHORED_YEAR) } }),
      })
      dev.political.exactFills = false
      await pipeline.start()
      expect(onThisThread).toHaveBeenCalledOnce()
    })

    // ATLAS-333: the downloads' bytes counted, the bar never still through them.
    it('moves the bar inside the relief’s download as its bytes arrive', async () => {
      const { deps, pipeline } = build({
        assets: fakeAssets({
          // Each tells its size first, as core's readBytes does; the relief then half in.
          landMask: {
            load: (onBytes) => {
              onBytes?.(0, 1000)
              return Promise.resolve(MASK)
            },
          },
          heightmap: {
            load: (onBytes) => {
              onBytes?.(0, 1000)
              onBytes?.(500, 1000)
              return Promise.resolve(DEM)
            },
          },
        }),
      })
      await pipeline.start()
      const [from, to] = STARTUP_SLICES.terrain
      const inside = (asMock(deps.ui.progress.report).mock.calls as [number, string][]).filter(
        ([fraction, label]) => label === FR('phaseTerrain') && fraction > from && fraction < to
      )
      expect(inside.length).toBeGreaterThan(0)
    })

    // Review QUAL-002: s01's « the composition of the texture moves the bar row by row ».
    it('moves the bar inside the texture’s composition, not only at its ends', async () => {
      const { deps, pipeline } = build()
      await pipeline.start()
      const [from, to] = STARTUP_SLICES.texture
      const inside = (asMock(deps.ui.progress.report).mock.calls as [number, string][]).filter(
        ([fraction, label]) => label === FR('phaseBake') && fraction > from && fraction < to
      )
      expect(inside.length).toBeGreaterThan(0)
    })

    // The same check as the land mask: rivers cropped to other ground would slide off their valleys.
    it('refuses rivers covering other ground than the relief, and says so', async () => {
      const river = { rank: 1, kind: 'River', name: 'Rhine', points: [{ u: 0, v: 0 }] }
      const slid = { ...META.bbox, east: META.bbox.east + 1 }
      const { deps, pipeline } = build({
        assets: fakeAssets({
          rivers: { load: () => Promise.resolve({ source: 'test', bbox: slid, rivers: [river] }) },
        }),
      })
      await pipeline.start()
      await Promise.resolve()
      expect(asMock(deps.ui.reportAssetFailure)).toHaveBeenCalledWith(
        'rivers',
        expect.objectContaining({ failure: 'semantic' })
      )
      expect(deps.sources.riverData).toEqual([])
    })

    it('installs rivers that arrived before the relief once the relief is in', async () => {
      const river = { rank: 1, kind: 'River', name: 'Rhine', points: [{ u: 0, v: 0 }] }
      const { deps, pipeline } = build({
        assets: fakeAssets({
          rivers: {
            load: () => Promise.resolve({ source: 'test', bbox: META.bbox, rivers: [river] }),
          },
        }),
      })
      await pipeline.start()
      await Promise.resolve()
      expect(deps.sources.riverData).toEqual([river])
      expect(asMock(deps.ui.reportAssetFailure)).not.toHaveBeenCalled()
    })

    // QUAL-005: each arrival order forced, so each of settleRivers' two callers is the one that fires.
    it.each(['rivers first', 'relief first'] as const)(
      'installs the rivers whichever arrives first — %s',
      async (order) => {
        const river = { rank: 1, kind: 'River', name: 'Rhine', points: [{ u: 0, v: 0 }] }
        const rivers = deferred<RiverSet>()
        const relief = deferred<typeof DEM>()
        const { deps, pipeline } = build({
          assets: fakeAssets({
            heightmap: { load: () => relief.promise },
            rivers: { load: () => rivers.promise },
          }),
        })
        const started = pipeline.start()
        if (order === 'rivers first') {
          rivers.resolve({ source: 'test', bbox: META.bbox, rivers: [river] })
          await flush()
          expect(deps.sources.riverData).toEqual([])
          relief.resolve(DEM)
          await started
        } else {
          relief.resolve(DEM)
          await started
          expect(deps.sources.riverData).toEqual([])
          rivers.resolve({ source: 'test', bbox: META.bbox, rivers: [river] })
          await flush()
        }
        expect(deps.sources.riverData).toEqual([river])
      }
    )

    // ARCH-001 (2026-10-12): draped before the relief source exists, every river sits at sea level.
    it('never rebuilds the rivers while the relief source is missing', async () => {
      const river = { rank: 1, kind: 'River', name: 'Rhine', points: [{ u: 0, v: 0 }] }
      const { deps, pipeline } = build({
        assets: fakeAssets({
          rivers: {
            load: () => Promise.resolve({ source: 'test', bbox: META.bbox, rivers: [river] }),
          },
        }),
      })
      const seen: boolean[] = []
      asMock(deps.layers.rebuildRivers).mockImplementation(() => {
        if (deps.sources.riverData.length > 0) seen.push(deps.sources.reliefSource !== null)
      })
      await pipeline.start()
      await Promise.resolve()
      expect(seen.length).toBeGreaterThan(0)
      expect(seen.every(Boolean)).toBe(true)
    })

    it('says so when the rivers fail, without touching anything else', async () => {
      const { deps, pipeline } = build({
        assets: fakeAssets({ rivers: { load: () => Promise.reject(new Error('404')) } }),
      })
      await pipeline.start()
      await Promise.resolve()
      expect(asMock(deps.ui.reportAssetFailure)).toHaveBeenCalledWith('rivers', expect.anything())
      expect(deps.sources.heightmap).toBe(DEM)
    })
  })

  describe('unmanaged errors', () => {
    it('writes nothing back once the app has been torn down mid-load', async () => {
      let gone = false
      const { deps, pipeline } = build({
        isDisposed: () => gone,
        assets: fakeAssets({
          heightmap: {
            load: () => {
              gone = true
              return Promise.resolve(DEM)
            },
          },
        }),
      })
      await pipeline.start()
      expect(asMock(deps.layers.rebuildRelief)).not.toHaveBeenCalled()
      expect(asMock(deps.layers.setTexture)).not.toHaveBeenCalled()
    })

    it('lets only the newest year settle the map', async () => {
      // Two rebuilds overlapping: the older one must not paint the map back to where the reader has
      // already left. Checked before every side effect, not only before the state write.
      const slow: RegionSet = { ...YEAR }
      const { deps, dev, pipeline } = build({
        assets: fakeAssets({
          regions: {
            load: (year: number) =>
              year === 1500
                ? new Promise((resolve) =>
                    setTimeout(() => {
                      resolve(slow)
                    }, 20)
                  )
                : Promise.resolve(YEAR),
          },
        }),
      })
      deps.sources.heightmap = DEM
      deps.sources.landMask = MASK
      dev.political.year = 1500
      const stale = pipeline.rebuildPolitical()
      dev.political.year = 1600
      await pipeline.rebuildPolitical()
      const afterNewest = asMock(deps.layers.rebuildBorders).mock.calls.length
      await stale
      expect(asMock(deps.layers.rebuildBorders).mock.calls.length).toBe(afterNewest)
    })
  })

  describe('edge cases', () => {
    it('does nothing at all before the elevation has landed', async () => {
      const { deps, pipeline } = build()
      await pipeline.rebuildPolitical()
      await pipeline.rebuildTexture()
      expect(asMock(deps.layers.setTexture)).not.toHaveBeenCalled()
      expect(asMock(deps.ui.progress.begin)).not.toHaveBeenCalled()
    })

    it('traces no borders before a year has been computed', async () => {
      const { deps, pipeline } = build()
      await pipeline.rebuildBorderGeometry()
      expect(asMock(deps.layers.rebuildBorders)).not.toHaveBeenCalled()
    })

    it('releases the compute on teardown', () => {
      const { pipeline } = build()
      expect(() => {
        pipeline.dispose()
      }).not.toThrow()
    })
  })
  describe('a map’s files asked for together (the dev, 2026-12-14)', () => {
    it('starts a changed year’s prepared file before its territories have arrived', async () => {
      const { pipeline, dev, territories, ready } = waitingTerritories()
      await pipeline.start()
      ready.mockClear()
      dev.political.year = 1200
      const change = pipeline.rebuildPolitical()
      await flush()
      expect(ready).toHaveBeenCalledWith(1200)
      territories.resolve(authoredAt(1200))
      await change
    })

    it('reads the prepared file once, the early read taken by its step', async () => {
      const { pipeline, dev, territories, ready } = waitingTerritories()
      await pipeline.start()
      ready.mockClear()
      dev.political.year = 1200
      const change = pipeline.rebuildPolitical()
      await flush()
      territories.resolve(authoredAt(1200))
      await change
      expect(ready.mock.calls.filter(([year]) => year === 1200)).toHaveLength(1)
    })

    it('starts a map prepared in the background’s files before its territories have arrived', async () => {
      const { pipeline, territories, ready } = waitingTerritories()
      await pipeline.start()
      ready.mockClear()
      pipeline.computeAhead(1300)
      await flush()
      expect(ready).toHaveBeenCalledWith(1300)
      territories.resolve(authoredAt(1300))
    })
  })
})
