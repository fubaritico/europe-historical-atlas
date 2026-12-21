import { afterEach, describe, expect, it, vi } from 'vitest'

import { citiesOnceOpen, loadCities, toLoadedCity } from './cityLoad'

import type { ContentCity } from '@europe-historical-atlas/core/data/contentFormat'

const SARKEL: ContentCity = {
  id: '113',
  place: {
    id: '121',
    name: { fr: 'Sarkel', en: null },
    lon: 42.27,
    lat: 47.7,
    wikidata: 'Q1068190',
    existsFrom: null,
    existsTo: null,
  },
  date: {
    kind: 'instant',
    at: { year: 1100, month: null, day: null, calendar: null, circa: false, margin: null },
  },
  importance: 'city',
  reasons: [],
  testimonies: [],
  holder: null,
  communities: [],
  chain: null,
  periodName: null,
  showInAtlas: false,
}

afterEach(() => {
  vi.restoreAllMocks()
})

/** A sink that keeps what it is handed. */
function sink() {
  const got: {
    cities: unknown[] | null
    failed: string | null
    territories?: unknown[]
    suzerains?: ReadonlyMap<number, readonly number[]>
    present?: ReadonlySet<number>
  } = {
    cities: null,
    failed: null,
  }
  return {
    got,
    setCities: (cities: readonly unknown[]) => {
      got.cities = [...cities]
    },
    setTerritories: (territories: readonly unknown[]) => {
      got.territories = [...territories]
    },
    setTerritorySuzerains: (suzerains: ReadonlyMap<number, readonly number[]>) => {
      got.suzerains = suzerains
    },
    setYearTerritories: (present: ReadonlySet<number>) => {
      got.present = present
    },
    setCitiesFailed: (reason: string) => {
      got.failed = reason
    },
  }
}

/**
 * A store holding a map of a year, and a source that keeps the years it is asked.
 * @param year - the year the page holds
 * @returns the store, the source's `load` and a way to change the year
 */
function page(year: number) {
  const state = { ...sink(), document: { year } }
  const load = vi.fn(() =>
    Promise.resolve({ cities: [], territories: [], hierarchy: { titles: [], links: [] } })
  )
  return { store: { getState: () => state }, load, state }
}

const at = (year: number) => ({
  kind: 'instant' as const,
  at: { year, month: null, day: null, calendar: null, circa: false, margin: null },
})

describe('cityLoad', () => {
  describe('happy path', () => {
    it('hands the store Sarkel with its French name, its position and its date', async () => {
      const into = sink()
      const thuringia = { id: 42, name: 'Thuringe', wikidata: null }
      const sheets = {
        cities: [SARKEL],
        territories: [thuringia],
        hierarchy: { titles: [], links: [] },
      }
      const load = vi.fn(() => Promise.resolve(sheets))
      await loadCities({ load }, 1100, into)
      // The year of the map open is the one asked of the source (CMS-676).
      expect(load).toHaveBeenCalledWith(1100)
      expect(into.got).toEqual({
        cities: [toLoadedCity(SARKEL)],
        failed: null,
        territories: [thuringia],
        suzerains: new Map(),
        present: new Set(),
      })
      expect(toLoadedCity(SARKEL)).toEqual({
        id: '113',
        name: 'Sarkel',
        lon: 42.27,
        lat: 47.7,
        date: SARKEL.date,
        holder: null,
        chain: null,
        holderSources: [],
      })
    })
  })

  describe('variants', () => {
    // CMS-495: one rule with the atlas (`core/data/cityName`).
    it('names a city by its name of the time in French, when its sheet has one', () => {
      const periodName: ContentCity['periodName'] = [
        { language: 'fr', form: 'Bela Vezha' },
        { language: 'en', form: 'White Tower' },
      ]
      expect(toLoadedCity({ ...SARKEL, periodName }).name).toBe('Bela Vezha')
    })

    it('keeps the holder and only the lines saying who held it, two sources disagreeing kept both', () => {
      const source = { id: '1', title: 'Duby', author: null, url: null }
      const venice = { name: 'Venise', wikidata: 'Q4948' }
      const byzantium = { name: 'Byzance', wikidata: 'Q12544' }
      const zadar: ContentCity = {
        ...SARKEL,
        holder: venice,
        testimonies: [
          { source, where: 'p. 12', quotation: null, subject: 'holder', holder: venice },
          { source, where: null, quotation: null, subject: 'population', population: 4000 },
          {
            source: { ...source, title: 'Ostrogorsky' },
            where: null,
            quotation: null,
            subject: 'holder',
            holder: byzantium,
          },
        ],
      }
      const city = toLoadedCity(zadar)
      expect(city.holder).toEqual(venice)
      expect(city.holderSources).toEqual([
        { title: 'Duby', where: 'p. 12', holder: venice },
        { title: 'Ostrogorsky', where: null, holder: byzantium },
      ])
    })
  })

  describe('the vassalage of the map open (CARTO-736)', () => {
    it('hands the store each territory’s suzerain at the year asked, never another year’s', async () => {
      const hierarchy = {
        titles: [
          { id: 'a', name: 'comte de Toulouse, 1100', wikidata: null, territory: 2 },
          { id: 'b', name: 'roi de France, 1100', wikidata: null, territory: 1 },
        ],
        links: [
          {
            id: '1',
            vassal: 'a',
            suzerain: 'b',
            nature: 'effective' as const,
            date: at(1100),
            lines: [],
          },
          {
            id: '2',
            vassal: 'b',
            suzerain: 'a',
            nature: 'effective' as const,
            date: at(1200),
            lines: [],
          },
        ],
      }
      const territories = [
        { id: 1, name: 'royaume de France', wikidata: null },
        { id: 2, name: 'comté de Toulouse', wikidata: null },
      ]
      const into = sink()
      await loadCities(
        { load: () => Promise.resolve({ cities: [], territories, hierarchy }) },
        1100,
        into
      )
      expect(into.got.suzerains).toEqual(new Map([[2, [1]]]))
      // The territories of the link of 1100 are present at 1100; the link of 1200 names no one more (CARTO-736)
      expect(into.got.present).toEqual(new Set([1, 2]))
    })

    it('says once a suzerain the export does not list, and hands it on all the same (REPO-765)', async () => {
      const error = vi.spyOn(console, 'error').mockImplementation(() => undefined)
      const hierarchy = {
        titles: [
          { id: 'a', name: 'comte de Toulouse, 1100', wikidata: null, territory: 2 },
          { id: 'b', name: 'roi de France, 1100', wikidata: null, territory: 1 },
        ],
        links: [
          {
            id: '1',
            vassal: 'a',
            suzerain: 'b',
            nature: 'effective' as const,
            date: at(1100),
            lines: [],
          },
        ],
      }
      const territories = [{ id: 2, name: 'comté de Toulouse', wikidata: null }]
      const into = sink()
      await loadCities(
        { load: () => Promise.resolve({ cities: [], territories, hierarchy }) },
        1100,
        into
      )
      expect(error).toHaveBeenCalledTimes(1)
      expect(error).toHaveBeenCalledWith(
        '[Cartographer] the links of 1100 name territories the export does not list: 1'
      )
      expect(into.got.suzerains).toEqual(new Map([[2, [1]]]))
      error.mockRestore()
    })
  })

  describe('the cities of the map open (CMS-676)', () => {
    it('loads at once on the start screen', () => {
      const { store, load } = page(1100)
      citiesOnceOpen({ load }, store, true)
      expect(load).toHaveBeenCalledWith(1100)
    })

    // The page holds an empty 1100 until its map is read: read before, the cities would be 1100's on a map of 1400.
    it('waits for the map, then loads the year the page holds at that moment', () => {
      const { store, load, state } = page(1100)
      const show = citiesOnceOpen({ load }, store, false)
      expect(load).not.toHaveBeenCalled()
      state.document = { year: 1400 }
      show()
      expect(load.mock.calls).toEqual([[1400]])
    })
  })

  describe('managed errors', () => {
    it('says a failed read to the store and to the console, and hands no city', async () => {
      const error = vi.spyOn(console, 'error').mockImplementation(() => undefined)
      const into = sink()
      await loadCities({ load: () => Promise.reject(new Error('HTTP 404')) }, 1100, into)
      expect(into.got).toEqual({ cities: null, failed: 'HTTP 404' })
      expect(error).toHaveBeenCalledTimes(1)
    })
  })

  describe('unmanaged errors', () => {
    it('says a thrown value that is not an error, as text', async () => {
      vi.spyOn(console, 'error').mockImplementation(() => undefined)
      const into = sink()
      // eslint-disable-next-line @typescript-eslint/prefer-promise-reject-errors -- the case under test
      await loadCities({ load: () => Promise.reject('offline') }, 1100, into)
      expect(into.got.failed).toBe('offline')
    })
  })

  // L5: N/A — an empty export is a list of none, which the slice and the panel say.
})
