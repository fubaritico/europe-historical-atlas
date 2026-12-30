import { afterEach, describe, expect, it, vi } from 'vitest'

import { CONTENT_FORMAT_VERSION } from '@europe-historical-atlas/core/data/contentFormat'
import { createAuthoredYearSource } from '@europe-historical-atlas/core/data/yearManifest'

import { namesKey } from '../src/loading/nameCache'
import { namedYear } from '../src/loading/namesRequest'
import { AUTHORED_FILES, META } from '../src/loading/testing/yearFixtures'
import { createDevState } from '../src/tunables/devState'
import { DEFAULT_NAME_PARAMS } from '../src/tunables/params'

import { bakeYearNames, territoriesOfContent } from './bakeYearNames'

import type { ContentTerritory } from '@europe-historical-atlas/core/data/contentFormat'
import type { Locale } from '@europe-historical-atlas/core/i18n/locale'

/** The manifest listing the fixture's year, on the fixture's frame. */
const MANIFEST = { version: 1, bbox: META.bbox, years: [1100] }

/** Every character measured alike: the placement's outcome is not this test's subject. */
const MEASURE = (characters: readonly string[]) =>
  Object.fromEntries(characters.map((c) => [c, { advance: 0.5, ascent: 0.7, descent: 0.2 }]))

/**
 * The bake's inputs for the fixture's year.
 * @param params - the names' settings
 * @returns the inputs
 */
function inputs(
  params = { ...DEFAULT_NAME_PARAMS },
  territories: readonly ContentTerritory[] = [],
  locale: Locale = 'fr',
  registry: unknown = AUTHORED_FILES.registry
) {
  return {
    territories,
    locale,
    year: 1100,
    files: {
      registry,
      territories: AUTHORED_FILES.territories,
      borders: AUTHORED_FILES.borders,
    },
    manifest: MANIFEST,
    heightmapMeta: META,
    measure: MEASURE,
    params,
  }
}

/**
 * The key the page computes for the fixture's year, along the page's own road: the year fetched and read by the
 * authored source, the names' settings as the page opens with them (`createDevState`).
 * @returns the key
 */
async function pageKey(
  territories: readonly ContentTerritory[] = [],
  locale: Locale = 'fr',
  registry: unknown = AUTHORED_FILES.registry
): Promise<string> {
  const files: Record<string, unknown> = {
    '/years/index.json': MANIFEST,
    '/years/1100/registry.json': registry,
    '/years/1100/territories.json': AUTHORED_FILES.territories,
    '/years/1100/borders.json': AUTHORED_FILES.borders,
  }
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string) =>
      Promise.resolve(new Response(JSON.stringify(files[url]), { status: 200 }))
    )
  )
  const loaded = await createAuthoredYearSource({
    manifestUrl: '/years/index.json',
    yearsBase: '/years',
  }).load(1100)
  if (loaded.authored === undefined) throw new Error('fixture: not an authored year')
  // As the page's names stage does (`stages/names.ts`): the year named in the page's language first
  return namesKey(namedYear(loaded.authored, territories, locale).year, {
    names: createDevState().names,
    bbox: loaded.authored.bbox,
    grid: META,
  })
}

afterEach(() => {
  vi.unstubAllGlobals()
})

// ATLAS-333: the names placed at the build are laid only under the page's key — so the two keys must be one.
describe('bakeYearNames', () => {
  describe('happy path', () => {
    it('bakes under the very key the page computes for the year it fetched', async () => {
      expect(bakeYearNames(inputs()).key).toBe(await pageKey())
    })
  })

  describe('variants', () => {
    it('bakes under another key once a setting differs from the page’s', async () => {
      const moved = bakeYearNames(inputs({ ...DEFAULT_NAME_PARAMS, capitals: true }))
      expect(moved.key).not.toBe(await pageKey())
    })

    // ATLAS-448: the names are written in the page's language, from the contribution's territories
    it('bakes each language under the key the page of that language computes, a named country renaming it', async () => {
      // The fixture's first country tied to a territory of the contribution by its Wikidata id
      const [first, ...rest] = AUTHORED_FILES.registry.territories
      if (first === undefined) throw new Error('fixture: no territory')
      const registry = {
        ...AUTHORED_FILES.registry,
        territories: [{ ...first, wikidata: 'Q999' }, ...rest],
      }
      const tied: ContentTerritory[] = [
        {
          id: 1,
          name: 'royaume de la fixture',
          wikidata: 'Q999',
          names: [{ language: 'en', form: 'Kingdom of the Fixture' }],
        },
      ]
      const french = bakeYearNames(inputs(undefined, tied, 'fr', registry))
      const english = bakeYearNames(inputs(undefined, tied, 'en', registry))
      expect(french.key).toBe(await pageKey(tied, 'fr', registry))
      expect(english.key).toBe(await pageKey(tied, 'en', registry))
      expect(french.key).not.toBe(english.key)
      expect(french.key).not.toBe(bakeYearNames(inputs(undefined, [], 'fr', registry)).key)
    })

    it('measures every character the names hold, the leader’s dot with them', () => {
      const measure = vi.fn(MEASURE)
      bakeYearNames({ ...inputs(), measure })
      const asked = measure.mock.calls[0]?.[0] ?? []
      expect(asked).toContain('·')
      expect(new Set(asked).size).toBe(asked.length)
    })
  })

  describe('managed errors', () => {
    it('refuses a year whose files do not read, naming the file', () => {
      expect(() =>
        bakeYearNames({ ...inputs(), files: { ...inputs().files, registry: { version: 'x' } } })
      ).toThrow('/years/1100/registry.json')
    })
  })

  describe('unmanaged errors', () => {
    it('refuses a relief frame that is not one', () => {
      expect(() => bakeYearNames({ ...inputs(), heightmapMeta: { width: 'wide' } })).toThrow()
    })

    it('refuses a content file that is not one, rather than place names the page would not', () => {
      expect(() => territoriesOfContent({ version: 'x' })).toThrow('content/atlas.json')
    })
  })

  describe('edge cases', () => {
    it('reads no territory from a content file written before they were exported', () => {
      expect(
        territoriesOfContent({ version: CONTENT_FORMAT_VERSION, events: [], cities: [] })
      ).toEqual([])
    })

    it('places every level of the year, on the names’ grid', () => {
      const { names } = bakeYearNames(inputs())
      expect(names.levels.length).toBeGreaterThan(0)
      expect(names.gridWidth).toBe(1200)
    })
  })
})
