import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { NAME_GRID_WIDTH } from '@europe-historical-atlas/core/pipeline/yearNames'
import { createLatestOnly } from '@europe-historical-atlas/core/utils/latestOnly'

import { createMapSources } from '../../sources/mapSources'
import { createDevState } from '../../tunables/devState'
import { namePlacement } from '../../tunables/params'
import { createNameCache, namesKey } from '../nameCache'
import { stubNameFace } from '../testing/nameFaceStubs'
import { AUTHORED_FILES, AUTHORED_YEAR, META, YEAR } from '../testing/yearFixtures'

import { missingNotes, rebuildYearNames, unplacedNote, unshortenedNote } from './names'

import type { MapLayers } from '../../scene/layers/mapLayers'
import type { MapSources } from '../../sources/mapSources'
import type { BakedNamesSource } from '../bakedNamesSource'
import type { PipelineContext } from '../pipelineContext'
import type { Heightmap } from '@europe-historical-atlas/core/data/heightmap'
import type { YearNames } from '@europe-historical-atlas/core/pipeline/yearNames'

/** What the names' compute answers with. */
const PLACED: YearNames = { levels: [], gridWidth: NAME_GRID_WIDTH, gridHeight: 1, unnamed: [] }

/** A context with the stage's collaborators, and its layers and compute as spies. */
interface Stage {
  readonly context: PipelineContext
  readonly sources: MapSources
  readonly rebuildNames: ReturnType<typeof vi.fn>
  readonly placeYearNames: ReturnType<typeof vi.fn>
}

/**
 * The world the stage runs in.
 * @param answer - what the names' compute does
 * @param baked - what the site's baked names answer — none by default, as on the dev server
 * @returns the context and its spies
 */
function stage(
  answer: () => Promise<YearNames> = () => Promise.resolve(PLACED),
  baked: BakedNamesSource['load'] = () => Promise.resolve(null)
): Stage {
  const sources = createMapSources()
  sources.heightmap = { meta: META } as unknown as Heightmap
  const rebuildNames = vi.fn()
  const placeYearNames = vi.fn(answer)
  const context = {
    sources,
    layers: { rebuildNames } as unknown as MapLayers,
    dev: createDevState(),
    isDisposed: () => false,
    box: { names: { placeYearNames } },
    assets: { bakedNames: { load: baked } },
    nameFace: null,
    namesGate: createLatestOnly(),
    nameCache: createNameCache(),
  } as unknown as PipelineContext
  return { context, sources, rebuildNames, placeYearNames }
}

beforeEach(() => {
  stubNameFace()
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('rebuildYearNames', () => {
  describe('happy path', () => {
    it('lays an authored year’s names on the map once they are placed', async () => {
      const { context, sources, rebuildNames } = stage()
      await rebuildYearNames(context, AUTHORED_YEAR)
      expect(sources.yearNames).toBe(PLACED)
      expect(sources.nameSheet?.cells.size).toBeGreaterThan(0)
      expect(rebuildNames).toHaveBeenCalledTimes(2)
    })

    it('asks for every level, by the year’s polities, with the placement the dev chose', async () => {
      const { context, placeYearNames } = stage()
      await rebuildYearNames(context, AUTHORED_YEAR)
      const request = placeYearNames.mock.calls[0]?.[0] as Parameters<
        PipelineContext['box']['names']['placeYearNames']
      >[0]
      expect(request.regions).toBe(AUTHORED_YEAR.regions)
      expect(request.bearersByLevel[0]).toHaveLength(AUTHORED_YEAR.regions.length)
      expect(Object.keys(request.names).length).toBeGreaterThan(0)
      expect(request.options).toEqual(namePlacement(context.dev.names))
      expect(request.gridHeight).toBe(Math.round((NAME_GRID_WIDTH * META.height) / META.width))
    })
  })

  // ATLAS-333: a year seen again comes back without its placement.
  describe('kept names', () => {
    it('lays a year named before at once, without asking for a placement', async () => {
      const { context, sources, placeYearNames } = stage()
      await rebuildYearNames(context, AUTHORED_YEAR)
      const sheet = sources.nameSheet
      await rebuildYearNames(context, YEAR)
      await rebuildYearNames(context, AUTHORED_YEAR)
      expect(placeYearNames).toHaveBeenCalledTimes(1)
      expect([sources.yearNames, sources.nameSheet]).toEqual([PLACED, sheet])
    })

    it('places the names again once the year is saved with other content', async () => {
      const [first, ...rest] = AUTHORED_FILES.registry.polities
      if (first === undefined) throw new Error('no polity in the test year')
      const registry = {
        ...AUTHORED_FILES.registry,
        polities: [{ ...first, shortName: 'Francia' }, ...rest],
      }
      const saved = {
        ...AUTHORED_YEAR,
        authored: { year: { ...AUTHORED_FILES, registry }, bbox: META.bbox },
      }
      const { context, placeYearNames } = stage()
      await rebuildYearNames(context, AUTHORED_YEAR)
      await rebuildYearNames(context, saved)
      expect(placeYearNames).toHaveBeenCalledTimes(2)
    })

    it('places the names again once a setting of theirs moved in the panel', async () => {
      const { context, placeYearNames } = stage()
      await rebuildYearNames(context, AUTHORED_YEAR)
      context.dev.names.capitals = !context.dev.names.capitals
      await rebuildYearNames(context, AUTHORED_YEAR)
      expect(placeYearNames).toHaveBeenCalledTimes(2)
    })

    // A reader stepping quickly through the years: each placement still counts for when he comes back.
    it('keeps a placement a newer year overtook, without laying it', async () => {
      let release: (names: YearNames) => void = () => undefined
      const slow = new Promise<YearNames>((resolve) => {
        release = resolve
      })
      let calls = 0
      const { context, sources, placeYearNames } = stage(() => {
        calls += 1
        return calls === 1 ? slow : Promise.resolve(PLACED)
      })
      const first = rebuildYearNames(context, AUTHORED_YEAR)
      // The first request is now waiting on its placement; the second overtakes it.
      await vi.waitFor(() => {
        expect(placeYearNames).toHaveBeenCalledTimes(1)
      })
      await rebuildYearNames(context, YEAR)
      const overtaken: YearNames = { ...PLACED, gridHeight: 7 }
      release(overtaken)
      await first
      expect(sources.yearNames).toBeNull()

      await rebuildYearNames(context, AUTHORED_YEAR)
      expect(placeYearNames).toHaveBeenCalledTimes(1)
      expect(sources.yearNames).toBe(overtaken)
    })

    it('keeps nothing from a placement that failed', async () => {
      vi.spyOn(console, 'error').mockImplementation(() => undefined)
      let fail = true
      const { context, sources, placeYearNames } = stage(() =>
        fail ? Promise.reject(new Error('worker gone')) : Promise.resolve(PLACED)
      )
      await rebuildYearNames(context, AUTHORED_YEAR)
      fail = false
      await rebuildYearNames(context, AUTHORED_YEAR)
      expect(placeYearNames).toHaveBeenCalledTimes(2)
      expect(sources.yearNames).toBe(PLACED)
    })
  })

  describe('variants', () => {
    // The dev, 2026-10-29: « on affiche le titre tel que tu le reçois, avec des majuscules et des minuscules ».
    it('writes the names as they are written by default, the short ones without their title', async () => {
      const { context, placeYearNames } = stage()
      await rebuildYearNames(context, AUTHORED_YEAR)
      const request = placeYearNames.mock.calls[0]?.[0] as Parameters<
        PipelineContext['box']['names']['placeYearNames']
      >[0]
      const written = Object.values(request.names)
      expect(written.some((name) => name !== name.toUpperCase())).toBe(true)
      expect(written.some((name) => name.startsWith('Kingdom of'))).toBe(false)
      // The letters as measured, unspaced: the spacing is the construction's (64 pixels at the sheet's 128 an em).
      expect(Object.values(request.glyphs)[0]?.advance).toBe(0.5)
    })

    // CARTO-307: the short name entered in the Cartographer is written as is.
    it('writes a polity’s own short name as it was entered', async () => {
      const [first, ...rest] = AUTHORED_FILES.registry.polities
      if (first === undefined) throw new Error('no polity in the test year')
      const registry = {
        ...AUTHORED_FILES.registry,
        polities: [{ ...first, shortName: 'Francia' }, ...rest],
      }
      const year = {
        ...AUTHORED_YEAR,
        authored: { year: { ...AUTHORED_FILES, registry }, bbox: META.bbox },
      }
      const { context, placeYearNames } = stage()
      await rebuildYearNames(context, year)
      const request = placeYearNames.mock.calls[0]?.[0] as Parameters<
        PipelineContext['box']['names']['placeYearNames']
      >[0]
      expect(request.names[first.id]).toBe('Francia')
    })

    // The dev, 2026-10-29: « je veux pouvoir, dans certains cas, forcer le nom court ».
    it('offers only the short name of a polity whose short name is forced, its full name kept for the others', async () => {
      const [first, second, ...rest] = AUTHORED_FILES.registry.polities
      if (first === undefined || second === undefined)
        throw new Error('two polities wanted in the test year')
      const registry = {
        ...AUTHORED_FILES.registry,
        polities: [{ ...first, forceShortName: true as const }, second, ...rest],
      }
      const year = {
        ...AUTHORED_YEAR,
        authored: { year: { ...AUTHORED_FILES, registry }, bbox: META.bbox },
      }
      const { context, placeYearNames } = stage()
      await rebuildYearNames(context, year)
      const request = placeYearNames.mock.calls[0]?.[0] as Parameters<
        PipelineContext['box']['names']['placeYearNames']
      >[0]
      expect([first.id in request.fullNames, request.fullNames[second.id]]).toEqual([
        false,
        second.name,
      ])
    })

    it('writes the names in capitals when the panel says so', async () => {
      const { context, placeYearNames } = stage()
      context.dev.names.capitals = true
      await rebuildYearNames(context, AUTHORED_YEAR)
      const request = placeYearNames.mock.calls[0]?.[0] as Parameters<
        PipelineContext['box']['names']['placeYearNames']
      >[0]
      expect(Object.values(request.names).every((name) => name === name.toUpperCase())).toBe(true)
    })

    it('takes the last year’s names off at once, before the new ones are placed', async () => {
      const { context, sources, rebuildNames } = stage(() => new Promise(() => undefined))
      sources.yearNames = PLACED
      void rebuildYearNames(context, AUTHORED_YEAR)
      await Promise.resolve()
      expect(sources.yearNames).toBeNull()
      expect(rebuildNames).toHaveBeenCalledTimes(1)
    })
  })

  describe('managed errors', () => {
    it('names no payload year, and says so', async () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
      const { context, placeYearNames } = stage()
      await rebuildYearNames(context, YEAR)
      expect(placeYearNames).not.toHaveBeenCalled()
      expect(warn).toHaveBeenCalledWith(expect.stringMatching(/not an authored year/))
    })

    it('gives up a request a newer one overtakes, before asking for its names', async () => {
      const { context, sources, placeYearNames } = stage()
      const first = rebuildYearNames(context, AUTHORED_YEAR)
      const second = rebuildYearNames(context, AUTHORED_YEAR)
      await Promise.all([first, second])
      expect(placeYearNames).toHaveBeenCalledTimes(1)
      expect(sources.yearNames).toBe(PLACED)
    })
  })

  describe('unmanaged errors', () => {
    it('leaves the map without names, and says so, when the placement fails', async () => {
      const error = vi.spyOn(console, 'error').mockImplementation(() => undefined)
      const { context, sources } = stage(() => Promise.reject(new Error('worker gone')))
      await rebuildYearNames(context, AUTHORED_YEAR)
      expect(sources.yearNames).toBeNull()
      expect(error).toHaveBeenCalledWith(
        '[atlas] the countries’ names could not be placed',
        expect.any(Error)
      )
    })
  })

  describe('edge cases', () => {
    it('loads the face again after a failed load, rather than keeping the failure', async () => {
      vi.spyOn(console, 'error').mockImplementation(() => undefined)
      let loads = 0
      vi.stubGlobal(
        'FontFace',
        class {
          /**
           * Fails the first time, loads the next.
           * @returns itself
           */
          load(): Promise<this> {
            loads += 1
            return loads === 1 ? Promise.reject(new Error('offline')) : Promise.resolve(this)
          }
        }
      )
      const { context, sources } = stage()
      await rebuildYearNames(context, AUTHORED_YEAR)
      expect(sources.yearNames).toBeNull()
      await rebuildYearNames(context, AUTHORED_YEAR)
      expect([loads, sources.yearNames]).toEqual([2, PLACED])
    })

    it('loads the face once for two years', async () => {
      const { context } = stage()
      await rebuildYearNames(context, AUTHORED_YEAR)
      const face = context.nameFace
      await rebuildYearNames(context, AUTHORED_YEAR)
      expect(context.nameFace).toBe(face)
    })
  })
})

/**
 * A placement whose levels refuse these countries.
 * @param refused - the polities each level found no room for
 * @returns the placement
 */
const levels = (...refused: string[][]): Pick<YearNames, 'levels'> => ({
  levels: refused.map((tooSmall) => ({ placed: [], tooSmall })),
})

// CARTO-599: a name its author hid is a choice, and the console counts it nowhere.
describe('missingNotes', () => {
  const ENGLAND = { id: 'en', name: 'Kingdom of England', shortName: 'England' }
  const WALES = { id: 'wa', name: 'Principality of Wales' }

  describe('happy path', () => {
    it('says the three lacks, in order: no name, no short name, no room', () => {
      const placed = { ...levels(['wa']), unnamed: ['x'] }
      expect(missingNotes(placed, [ENGLAND, WALES], [ENGLAND, WALES])).toEqual([
        '[atlas] 1 countries have no name to write.',
        '[atlas] 1 countries have no short name — the map writes their name without its title: Principality of Wales.',
        '[atlas] No room for the name of 1 countries, at one level at least: Principality of Wales.',
      ])
    })
  })

  describe('variants', () => {
    // ATLAS-448: a country named from the contribution has its entered short name set aside — not an author's omission
    it('reads whether a short name was entered in the registry as entered, the other lacks in the names written', () => {
      const placed = { ...levels(['en']), unnamed: [] }
      const written = [{ id: 'en', name: "Royaume d'Angleterre" }]
      expect(missingNotes(placed, written, [ENGLAND])).toEqual([
        "[atlas] No room for the name of 1 countries, at one level at least: Royaume d'Angleterre.",
      ])
    })

    it('counts nowhere a country whose name is hidden', () => {
      const placed = { ...levels(['wa']), unnamed: ['wa'] }
      expect(
        missingNotes(
          placed,
          [ENGLAND, { ...WALES, showName: false }],
          [ENGLAND, { ...WALES, showName: false }]
        )
      ).toEqual([])
    })
  })

  // L3, L4: N/A — messages built from a placement and a registry, nothing refused.

  describe('edge cases', () => {
    it('says nothing when every country is named', () => {
      expect(missingNotes({ ...levels([]), unnamed: [] }, [ENGLAND], [ENGLAND])).toEqual([])
    })
  })
})

// ATLAS-310: a country no level names is said in the console, never left silent (the dev, 2026-10-11).
describe('unplacedNote', () => {
  const POLITIES = [
    { id: 'duchy-of-naples', name: 'Duchy of Naples' },
    { id: 'duchy-of-amalfi', name: 'Duchy of Amalfi' },
    { id: 'republic-of-ragusa', name: 'Republic of Ragusa' },
  ]

  describe('happy path', () => {
    it('names the countries no room was found for, by their registry name', () => {
      expect(unplacedNote(levels(['duchy-of-naples', 'duchy-of-amalfi']), POLITIES)).toBe(
        '[atlas] No room for the name of 2 countries, at one level at least: Duchy of Naples, Duchy of Amalfi.'
      )
    })
  })

  describe('variants', () => {
    it('says a country refused at several levels once', () => {
      expect(
        unplacedNote(
          levels(['republic-of-ragusa'], ['duchy-of-naples', 'republic-of-ragusa']),
          POLITIES
        )
      ).toBe(
        '[atlas] No room for the name of 2 countries, at one level at least: Duchy of Naples, Republic of Ragusa.'
      )
    })
  })

  // L3, L4: N/A — a message built from a placement and a registry, nothing refused.

  describe('edge cases', () => {
    it('says nothing when every country is named', () => {
      expect(unplacedNote(levels([], []), POLITIES)).toBeNull()
    })
  })
})

// CARTO-307, the dev, 2026-10-29: « un pays sans nom court est signalé par la console ».
describe('unshortenedNote', () => {
  describe('happy path', () => {
    it('names the polities with no short name entered, by their formal name', () => {
      expect(
        unshortenedNote([
          { id: 'fr', name: 'Kingdom of France' },
          { id: 'en', name: 'Kingdom of England', shortName: 'England' },
          { id: 'cu', name: 'Cumans' },
        ])
      ).toBe(
        '[atlas] 2 countries have no short name — the map writes their name without its title: Kingdom of France, Cumans.'
      )
    })
  })

  // L2, L3, L4: N/A — one list filtered into one sentence.

  describe('edge cases', () => {
    it('says nothing when every polity has its short name', () => {
      expect(
        unshortenedNote([{ id: 'en', name: 'Kingdom of England', shortName: 'England' }])
      ).toBeNull()
    })
  })
})

describe('rebuildYearNames, the countries named nowhere', () => {
  it('warns once a placement of the countries it found no room for', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const [first] = AUTHORED_FILES.registry.polities
    if (first === undefined) throw new Error('no polity in the test year')
    const { context } = stage(() =>
      Promise.resolve({ ...PLACED, levels: [{ placed: [], tooSmall: [first.id] }] })
    )
    await rebuildYearNames(context, AUTHORED_YEAR)
    expect(warn.mock.calls.filter(([text]) => String(text).includes('No room'))).toHaveLength(1)
    // The year's polities have no short name: that is said once too.
    expect(warn.mock.calls.filter(([text]) => String(text).includes('no short name'))).toHaveLength(
      1
    )
  })
})

/**
 * The page's key for the test year, as the stage computes it.
 * @returns the key
 */
function keyOfTestYear(): string {
  const authored = AUTHORED_YEAR.authored
  if (authored === undefined) throw new Error('fixture: not an authored year')
  return namesKey(authored.year, { names: createDevState().names, bbox: authored.bbox, grid: META })
}

/** Names the build placed, one level, one polity too small to name. */
const BUILT: YearNames = {
  levels: [{ placed: [], tooSmall: ['byz'] }],
  gridWidth: NAME_GRID_WIDTH,
  gridHeight: 1,
  unnamed: [],
}

/**
 * Whether the console warned with a text holding these words.
 * @param warn - the spy on `console.warn`
 * @param words - the words
 * @returns `true` when one warning held them
 */
function warned(warn: { mock: { calls: unknown[][] } }, words: string): boolean {
  return warn.mock.calls.some(([text]) => String(text).includes(words))
}

// ATLAS-333: the names placed at the build, laid when their key is the page's; placed here otherwise, and said.
describe('rebuildYearNames, the names placed at the build', () => {
  describe('happy path', () => {
    it('lays the build’s names under the page’s key, without asking for a placement', async () => {
      const { context, sources, placeYearNames } = stage(undefined, () =>
        Promise.resolve({ version: 1, key: keyOfTestYear(), names: BUILT })
      )
      await rebuildYearNames(context, AUTHORED_YEAR)
      expect(placeYearNames).not.toHaveBeenCalled()
      expect(sources.yearNames).toBe(BUILT)
    })
  })

  describe('variants', () => {
    it('places the names here, and says so, when the site has none for the year', async () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
      const { context, sources, placeYearNames } = stage()
      await rebuildYearNames(context, AUTHORED_YEAR)
      expect(placeYearNames).toHaveBeenCalledTimes(1)
      expect(sources.yearNames).toBe(PLACED)
      expect(warned(warn, 'no names placed at the build')).toBe(true)
    })

    it('places the names here when the build placed them for another version of the year', async () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
      const { context, sources } = stage(undefined, () =>
        Promise.resolve({ version: 1, key: 'an older year', names: BUILT })
      )
      await rebuildYearNames(context, AUTHORED_YEAR)
      expect(sources.yearNames).toBe(PLACED)
      expect(warned(warn, 'another version of the year')).toBe(true)
    })
  })

  describe('managed errors', () => {
    it('places the names here, said as an error, when the build’s file cannot be read', async () => {
      const error = vi.spyOn(console, 'error').mockImplementation(() => undefined)
      const { context, sources } = stage(undefined, () => Promise.reject(new Error('HTTP 500')))
      await rebuildYearNames(context, AUTHORED_YEAR)
      expect(sources.yearNames).toBe(PLACED)
      expect(warned(error, 'cannot be read')).toBe(true)
    })
  })

  describe('edge cases', () => {
    it('keeps the build’s names, so the year comes back from the cache', async () => {
      const load = vi.fn(() =>
        Promise.resolve({ version: 1 as const, key: keyOfTestYear(), names: BUILT })
      )
      const { context } = stage(undefined, load)
      await rebuildYearNames(context, AUTHORED_YEAR)
      await rebuildYearNames(context, AUTHORED_YEAR)
      expect(load).toHaveBeenCalledTimes(1)
    })
  })

  // L4: N/A — a failed read is handled above; nothing else is asked of the build's file.
})
