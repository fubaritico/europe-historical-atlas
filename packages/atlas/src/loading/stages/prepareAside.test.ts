// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { httpError } from '@europe-historical-atlas/core/data/assetError'
import { overlapsKey } from '@europe-historical-atlas/core/pipeline/bakedOverlaps'
import * as settleYearModule from '@europe-historical-atlas/core/pipeline/settleYear'

import { stubNameFace } from '../testing/nameFaceStubs'
import {
  asMock,
  build,
  deferred,
  fakeAssets,
  shelvingLayers,
  tilesMeta,
} from '../testing/pipelineStubs'
import { AUTHORED_FILES, AUTHORED_YEAR, META, YEAR } from '../testing/yearFixtures'

import type { RegionSet } from '@europe-historical-atlas/core/data/regionSource'

/** A map always quiet: the laying never waits in these tests, unless one says so. */
const QUIET = (): Promise<void> => Promise.resolve()

/**
 * The test's authored year under another year's number — its own files, as on disk: the names are cached by the year's
 * content, so two years sharing one file would share one placement.
 * @param year - the year
 * @returns the year, read as the atlas reads it
 */
function authoredIn(year: number): RegionSet {
  return {
    ...AUTHORED_YEAR,
    year,
    authored: { year: { ...AUTHORED_FILES, year }, bbox: META.bbox },
  }
}

/**
 * A map started on 1100, authored, its names laid, setting years aside as the shelf does; each year read as asked.
 * @param load - how a year is read; authored years by default
 * @returns the pipeline, its deps and the years read
 */
async function startedOn1100(
  load: (year: number) => Promise<RegionSet> = (year) => Promise.resolve(authoredIn(year))
) {
  stubNameFace()
  const loads: number[] = []
  const built = build({
    assets: fakeAssets({
      regions: {
        load: (year: number) => {
          loads.push(year)
          return load(year)
        },
      },
    }),
  })
  shelvingLayers(built.deps.layers, built.deps.sources)
  await built.pipeline.start()
  return { ...built, loads }
}

beforeEach(() => {
  vi.spyOn(console, 'warn').mockImplementation(() => undefined)
  vi.spyOn(console, 'error').mockImplementation(() => undefined)
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

// ATLAS-333, the dev, 2026-11-08 evening: the maps either side prepared in the background, never shown.
describe('prepareAside', () => {
  describe('happy path', () => {
    it('lays 1200 aside behind 1100, and puts 1100 back as it was', async () => {
      const { deps, pipeline } = await startedOn1100()
      const fillsBefore = asMock(deps.layers.rebuildFills).mock.calls.length
      await expect(pipeline.prepareAside(1200, () => true, QUIET)).resolves.toEqual({
        kind: 'ready',
      })
      expect(asMock(deps.layers.shelveYear).mock.calls).toEqual([[1100], [1200]])
      expect(asMock(deps.layers.restoreYear)).toHaveBeenLastCalledWith(1100)
      expect(asMock(deps.layers.rebuildFills).mock.calls.length).toBe(fillsBefore + 1)
      expect([deps.sources.askedYear, deps.sources.regionSet?.year]).toEqual([1100, 1100])
    })

    it('stands the events and the cities of the map laid aside under its own year, not the one shown', async () => {
      // The cities and the events are those of the year asked when they are stood (ATLAS-341): a map laid aside
      // under the shown year would be shelved with the shown year's cities.
      const { deps, pipeline } = await startedOn1100()
      const stoodUnder: (number | null)[] = []
      asMock(deps.layers.rebuildEvents).mockImplementation(() => {
        stoodUnder.push(deps.sources.askedYear)
      })
      await pipeline.prepareAside(1200, () => true, QUIET)
      expect(stoodUnder).toEqual([1200])
    })
  })

  describe('variants', () => {
    // ATLAS-396, the dev, 2026-11-10: a click on a map being prepared joins it — one read, one cut, never two.
    // Review QUAL-003: the decision itself — the compute does not wait for quiet, only the laying does.
    it('computes 1200 before the map is quiet, and sets nothing aside until it is', async () => {
      const { deps, pipeline, loads } = await startedOn1100()
      const lay = vi.spyOn(settleYearModule, 'settleAuthoredYear')
      const quiet = deferred<undefined>()
      const preparing = pipeline.prepareAside(
        1200,
        () => true,
        () => quiet.promise
      )
      await vi.waitFor(() => {
        expect(lay).toHaveBeenCalled()
      })
      const asideBeforeQuiet = asMock(deps.layers.shelveYear).mock.calls.some(([y]) => y === 1200)
      quiet.resolve(undefined)
      expect([loads, asideBeforeQuiet, await preparing]).toEqual([
        [1100, 1200],
        false,
        { kind: 'ready' },
      ])
    })

    it('lays 1200 for the click from its preparation in flight, read and settled once', async () => {
      const { deps, dev, pipeline, loads } = await startedOn1100()
      const lay = vi.spyOn(settleYearModule, 'settleAuthoredYear')
      const quiet = deferred<undefined>()
      const preparing = pipeline.prepareAside(
        1200,
        () => true,
        () => quiet.promise
      )
      dev.political.year = 1200
      await pipeline.rebuildPolitical()
      quiet.resolve(undefined)
      expect([loads, lay.mock.calls.length, deps.sources.askedYear, await preparing]).toEqual([
        [1100, 1200],
        1,
        1200,
        { kind: 'ready' },
      ])
    })

    // The read the preparation did not get through is the year's failure, told as an ordinary load tells it.
    it('tells the click the very error the read of its preparation threw', async () => {
      const offline = new TypeError('Failed to fetch')
      const { deps, dev, pipeline, loads } = await startedOn1100((year) =>
        year === 1200 ? Promise.reject(offline) : Promise.resolve(authoredIn(year))
      )
      const preparing = pipeline.prepareAside(1200, () => true, QUIET)
      dev.political.year = 1200
      await pipeline.rebuildPolitical()
      expect([loads, await preparing]).toEqual([
        [1100, 1200],
        { kind: 'failed', recoverable: true, error: offline },
      ])
      expect(asMock(deps.ui.reportAssetFailure)).toHaveBeenCalledWith('regions', offline)
    })

    it('loads the year whole when its preparation was computed under other settings', async () => {
      const { deps, dev, pipeline, loads } = await startedOn1100()
      const quiet = deferred<undefined>()
      void pipeline.prepareAside(
        1200,
        () => true,
        () => quiet.promise
      )
      asMock(deps.layers.yearStamp).mockReturnValue('another relief')
      dev.political.year = 1200
      await pipeline.rebuildPolitical()
      expect(loads).toEqual([1100, 1200, 1200])
    })

    // ATLAS-396: its first showing was one frame of 43 ms on the built site, the buffers sent to the GPU then.
    it('sends 1200 to the GPU unseen once it is aside, before 1100 comes back', async () => {
      const { deps, pipeline } = await startedOn1100()
      await pipeline.prepareAside(1200, () => true, QUIET)
      expect(asMock(deps.layers.uploadYear).mock.calls).toEqual([[1200]])
      const [, aside] = asMock(deps.layers.shelveYear).mock.invocationCallOrder
      const [upload] = asMock(deps.layers.uploadYear).mock.invocationCallOrder
      const back = asMock(deps.layers.restoreYear).mock.invocationCallOrder.at(-1)
      expect([(aside ?? 0) < (upload ?? 0), (upload ?? 0) < (back ?? 0)]).toEqual([true, true])
    })

    // Measured on the built site, 2026-11-08: building the names' layer on a first showing cost ~150 ms.
    it('sets 1200 aside with its names laid, so it shows whole', async () => {
      const { deps, pipeline } = await startedOn1100()
      const shelve = asMock(deps.layers.shelveYear).getMockImplementation() as
        ((year: number) => void) | undefined
      if (shelve === undefined) throw new Error('test: the shelf is not wired')
      // The real shelf empties the names with the year; this one keeps 1100's, so 1200's are told from them.
      const shownNames = deps.sources.yearNames
      const namedWhenAside: Record<number, boolean> = {}
      asMock(deps.layers.shelveYear).mockImplementation((year: number) => {
        const names = deps.sources.yearNames
        namedWhenAside[year] = names !== null && names !== shownNames
        shelve(year)
      })
      await pipeline.prepareAside(1200, () => true, QUIET)
      expect(namedWhenAside[1200]).toBe(true)
    })

    it('reads nothing for the map shown, nor for one already aside', async () => {
      const { pipeline, loads } = await startedOn1100()
      await pipeline.prepareAside(1200, () => true, QUIET)
      await pipeline.prepareAside(1100, () => true, QUIET)
      await pipeline.prepareAside(1200, () => true, QUIET)
      expect(loads).toEqual([1100, 1200])
    })

    it('puts a map off while a change of year is being drawn', async () => {
      const next = deferred<RegionSet>()
      const { dev, pipeline } = await startedOn1100((year) =>
        year === 1300 ? next.promise : Promise.resolve(authoredIn(year))
      )
      dev.political.year = 1300
      const change = pipeline.rebuildPolitical()
      await expect(pipeline.prepareAside(1200, () => true, QUIET)).resolves.toEqual({
        kind: 'later',
        why: 'a change of year is being drawn',
      })
      next.resolve(authoredIn(1300))
      await change
    })

    it('lays nothing aside once the map is no longer wanted', async () => {
      const { deps, pipeline } = await startedOn1100()
      await expect(pipeline.prepareAside(1200, () => false, QUIET)).resolves.toEqual({
        kind: 'dropped',
      })
      expect(asMock(deps.layers.shelveYear)).not.toHaveBeenCalled()
    })

    it('frees through the layers every map aside but the window', async () => {
      const { deps, pipeline } = await startedOn1100()
      pipeline.keepYears([1100, 1200])
      expect(asMock(deps.layers.keepYears)).toHaveBeenCalledWith([1100, 1200])
    })
  })

  describe('managed errors', () => {
    it('answers a compute that broke irreversible — a defect, never tried again', async () => {
      const { pipeline } = await startedOn1100()
      const defect = new Error('the settling broke')
      vi.spyOn(settleYearModule, 'settleAuthoredYear').mockImplementation(() => {
        throw defect
      })
      await expect(pipeline.prepareAside(1200, () => true, QUIET)).resolves.toEqual({
        kind: 'failed',
        recoverable: false,
        error: defect,
      })
    })

    it('qualifies a network failure recoverable, an absent file irreversible', async () => {
      const { pipeline } = await startedOn1100((year) => {
        if (year === 1200) return Promise.reject(new TypeError('Failed to fetch'))
        if (year === 1300) return Promise.reject(httpError('yearTerritories', '/years/1300', 404))
        return Promise.resolve(authoredIn(year))
      })
      const network = await pipeline.prepareAside(1200, () => true, QUIET)
      const absent = await pipeline.prepareAside(1300, () => true, QUIET)
      expect(network).toMatchObject({ kind: 'failed', recoverable: true })
      expect(absent).toMatchObject({ kind: 'failed', recoverable: false })
    })

    it('skips a year the texture carries: it cannot be set aside', async () => {
      const { deps, pipeline } = await startedOn1100((year) =>
        Promise.resolve(year === 1200 ? { ...YEAR, year } : authoredIn(year))
      )
      await expect(pipeline.prepareAside(1200, () => true, QUIET)).resolves.toEqual({
        kind: 'skipped',
        why: 'its countries are painted in the texture',
      })
      expect(asMock(deps.layers.shelveYear)).not.toHaveBeenCalled()
    })
  })

  describe('unmanaged errors', () => {
    // Review ARCH-004: a background task never leaves the reader a half-made map.
    it('frees a map that fails half laid and puts the map shown back, then throws on', async () => {
      const { deps, pipeline } = await startedOn1100()
      asMock(deps.layers.rebuildBorders).mockImplementationOnce(() => {
        throw new Error('defect')
      })
      await expect(pipeline.prepareAside(1200, () => true, QUIET)).rejects.toThrow('defect')
      expect(asMock(deps.layers.discardYear)).toHaveBeenCalledOnce()
      expect(asMock(deps.layers.restoreYear)).toHaveBeenLastCalledWith(1100)
      expect([deps.sources.askedYear, deps.sources.regionSet?.year]).toEqual([1100, 1100])
      expect(asMock(deps.layers.holdsYear)(1200)).toBe(false)
    })
  })

  describe('edge cases', () => {
    // ATLAS-396: computed at once even while the map shown is busy, laid later — and the try again reads nothing twice,
    // the compute kept in the register.
    it('computes while the names of the map shown are not laid, and lays it later without reading it again', async () => {
      const { deps, pipeline, loads } = await startedOn1100()
      const names = deps.sources.yearNames
      deps.sources.yearNames = null
      const first = await pipeline.prepareAside(1200, () => true, QUIET)
      deps.sources.yearNames = names
      const second = await pipeline.prepareAside(1200, () => true, QUIET)
      expect([first, second, loads]).toEqual([
        { kind: 'later', why: 'the names of the map shown are not laid yet' },
        { kind: 'ready' },
        [1100, 1200],
      ])
    })

    it('lays nothing when the window moved on while it waited for quiet', async () => {
      const { deps, pipeline } = await startedOn1100()
      let wanted = true
      const preparing = pipeline.prepareAside(
        1200,
        () => wanted,
        () => {
          wanted = false
          return Promise.resolve()
        }
      )
      expect(await preparing).toEqual({ kind: 'dropped' })
      expect(asMock(deps.layers.shelveYear).mock.calls.some(([y]) => y === 1200)).toBe(false)
    })

    // Copilot's review of PR #7: the reader asks for 1200 while it waits for quiet, then goes back to 1100 — the cut
    // taken is the change's, closed by it; laid aside here, its pictures would be closed ones.
    it('lays nothing aside that the reader took meanwhile, and computes it again later', async () => {
      const { deps, dev, pipeline, loads } = await startedOn1100()
      const first = await pipeline.prepareAside(
        1200,
        () => true,
        async () => {
          dev.political.year = 1200
          const change = pipeline.rebuildPolitical()
          pipeline.cancelPolitical()
          dev.political.year = 1100
          await change
        }
      )
      const shelved = asMock(deps.layers.shelveYear).mock.calls.some(([y]) => y === 1200)
      const second = await pipeline.prepareAside(1200, () => true, QUIET)
      expect([first, shelved, second, loads.filter((y) => y === 1200).length]).toEqual([
        { kind: 'later', why: 'the reader asked for it meanwhile' },
        false,
        { kind: 'ready' },
        2,
      ])
    })

    // Reviews ARCH-004, QUAL-001: settings changed during the wait — never laid as the map's own, computed again.
    it('computes 1200 again when the map changed while it waited for quiet', async () => {
      const { deps, pipeline, loads } = await startedOn1100()
      const first = await pipeline.prepareAside(
        1200,
        () => true,
        () => {
          asMock(deps.layers.yearStamp).mockReturnValue('another relief')
          return Promise.resolve()
        }
      )
      const second = await pipeline.prepareAside(1200, () => true, QUIET)
      expect([first, second, loads]).toEqual([
        { kind: 'later', why: 'the map changed while it was computed' },
        { kind: 'ready' },
        [1100, 1200, 1200],
      ])
    })

    // Reviews of PR #7's fixes: a cut the register still holds, computed under settings that changed, is let go — its
    // decoded pictures closed by its owner, never left to no one.
    it('closes the farthest tiles of a map computed under settings that changed while it waited', async () => {
      stubNameFace()
      const close = vi.fn()
      const picture = { close } as unknown as ImageBitmap
      const built = build({
        assets: fakeAssets({
          regions: { load: (year: number) => Promise.resolve(authoredIn(year)) },
          imageTiles: {
            // The key is the map's territories and registry, the same for every year here.
            meta: () => Promise.resolve(tilesMeta(overlapsKey(AUTHORED_FILES))),
            tile: () => Promise.resolve(picture),
          },
        }),
      })
      shelvingLayers(built.deps.layers, built.deps.sources)
      await built.pipeline.start()
      close.mockClear()
      const outcome = await built.pipeline.prepareAside(
        1200,
        () => true,
        () => {
          asMock(built.deps.layers.yearStamp).mockReturnValue('another relief')
          return Promise.resolve()
        }
      )
      expect([outcome.kind, close.mock.calls.length]).toEqual(['later', 1])
    })

    it('holds the prepared map aside and the shown one on screen, never the reverse', async () => {
      const { deps, pipeline } = await startedOn1100()
      await pipeline.prepareAside(1200, () => true, QUIET)
      expect([asMock(deps.layers.holdsYear)(1200), asMock(deps.layers.holdsYear)(1100)]).toEqual([
        true,
        false,
      ])
    })
  })
})
