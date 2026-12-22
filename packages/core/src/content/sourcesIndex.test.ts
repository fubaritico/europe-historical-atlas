import { describe, expect, it } from 'vitest'

import { slugOf } from './addressOf'
import { citiesIndex } from './sourcesIndex'

import type { IndexNode } from './sourcesIndex'
import type { CityImportance } from '../data/cityImportance'
import type {
  ContentChainReading,
  ContentCity,
  ContentSource,
  ContentTerritory,
  ContentTestimony,
} from '../data/contentFormat'
import type { ChainEnd } from '../data/hierarchyChain'

/** France, Toulouse under it, Carcassonne under Toulouse; Venice alone; a county no link places. */
const TERRITORIES: ContentTerritory[] = [
  { id: 1, name: 'royaume de France', wikidata: 'Q1' },
  { id: 2, name: 'comté de Toulouse', wikidata: 'Q2' },
  { id: 3, name: 'vicomté de Carcassonne', wikidata: null },
  { id: 4, name: 'république de Venise', wikidata: 'Q4' },
  { id: 5, name: 'comté de Foix', wikidata: null },
]

const SISIC: ContentSource = { id: '12', title: 'Povijest Hrvata', author: 'Šišić', url: null }
const DEVIC: ContentSource = {
  id: '30',
  title: 'Histoire de Languedoc',
  author: 'Devic',
  url: null,
}

/**
 * A testimony giving a city to a holder.
 * @param source - the source
 * @param holder - the holder's name
 * @param byDistrict - whether it is taken from the city's district
 * @returns the testimony
 */
const held = (source: ContentSource, holder: string, byDistrict = false): ContentTestimony => ({
  source,
  where: null,
  quotation: null,
  subject: 'holder',
  holder: { name: holder, wikidata: null },
  ...(byDistrict ? { byDistrict: true as const } : {}),
})

/**
 * A reading of a chain, by its territories from the city's own up.
 * @param territories - the territories' numbers
 * @param end - why it stops
 * @returns the reading
 */
const reading = (
  territories: readonly number[],
  end: ChainEnd = 'sovereign'
): ContentChainReading => ({
  territories: territories.map((territory, at) => ({
    territory,
    name: `territoire ${String(territory)}`,
    wikidata: null,
    via: at === 0 ? null : `e${String(territory)}`,
  })),
  end,
})

/** What a test says of a city. */
interface Sheet {
  /** Its chain's readings, or none for a sheet that names no territory. */
  chain?: ContentChainReading[]
  /** Its testimonies. */
  testimonies?: ContentTestimony[]
  /** Its importance. */
  importance?: CityImportance
}

/**
 * A city sheet of 1100.
 * @param id - its id
 * @param name - its French name
 * @param sheet - its chain, its testimonies, its importance
 * @returns the sheet
 */
const city = (id: string, name: string, sheet: Sheet = {}): ContentCity => ({
  id,
  place: {
    id: `p${id}`,
    name: { fr: name, en: null },
    lon: 2,
    lat: 43,
    wikidata: null,
    existsFrom: null,
    existsTo: null,
  },
  periodName: null,
  date: {
    kind: 'instant',
    at: { year: 1100, month: null, day: null, calendar: null, circa: false, margin: null },
  },
  importance: sheet.importance ?? 'city',
  reasons: [],
  testimonies: sheet.testimonies ?? [],
  holder: null,
  person: null,
  chain: sheet.chain ?? null,
  communities: [],
  showInAtlas: false,
})

/**
 * The index of some cities of 1100.
 * @param cities - the sheets
 * @param limit - the most cities a page holds
 * @returns the index
 */
const indexOf = (cities: readonly ContentCity[], limit = 200) =>
  citiesIndex({ year: 1100, cities, territories: TERRITORIES, slug: slugOf, limit })

/**
 * A node as its name, its count, the names on its own pages, and its vassals alike.
 * @param node - the node
 * @returns its outline
 */
const outline = (node: IndexNode): unknown => [
  node.name,
  node.cities,
  node.pages.flatMap(({ items }) => items.map(({ name }) => name.fr)),
  node.vassals.map(outline),
]

/**
 * A testimony giving a city to the holder of Wikidata id Q224, under the name a source writes.
 * @param name - the name written
 * @returns the testimony
 */
const one = (name: string): ContentTestimony => ({
  source: SISIC,
  where: null,
  quotation: null,
  subject: 'holder',
  holder: { name, wikidata: 'Q224' },
})

/**
 * How many cities the pages of a node and of its vassals list.
 * @param node - the node
 * @returns the count
 */
const filedUnder = (node: IndexNode): number =>
  node.pages.reduce((sum, { items }) => sum + items.length, 0) +
  node.vassals.reduce((sum, vassal) => sum + filedUnder(vassal), 0)

const PARIS = city('1', 'Paris', { chain: [reading([1])], importance: 'capital' })
const TOULOUSE = city('2', 'Toulouse', { chain: [reading([2, 1])], importance: 'large-city' })
const CARCASSONNE = city('3', 'Carcassonne', { chain: [reading([3, 2, 1])] })
const ALBI = city('4', 'Albi', { chain: [reading([2, 1])] })

const written = (holder: { name: string; wikidata: string | null; territory?: number }) => ({
  source: SISIC,
  where: null,
  quotation: null,
  subject: 'holder' as const,
  holder,
})

describe('citiesIndex', () => {
  describe('happy path', () => {
    it('files a city under its sovereign, all on one page while they fit it, each saying its chain', () => {
      const index = indexOf([PARIS, TOULOUSE, CARCASSONNE, ALBI])
      expect(index.sovereigns.map(outline)).toEqual([
        ['royaume de France', 4, ['Albi', 'Carcassonne', 'Paris', 'Toulouse'], []],
      ])
      const [page] = index.sovereigns[0]?.pages ?? []
      expect(page?.items[1]?.chain).toEqual([
        'vicomté de Carcassonne',
        'comté de Toulouse',
        'royaume de France',
      ])
    })

    // The bound: a territory over the limit opens on its direct vassals, each filed the same way.
    it('splits a territory that holds more than a page into its own cities and its direct vassals', () => {
      const index = indexOf([PARIS, TOULOUSE, CARCASSONNE, ALBI], 3)
      expect(index.sovereigns.map(outline)).toEqual([
        [
          'royaume de France',
          4,
          ['Paris'],
          [['comté de Toulouse', 3, ['Albi', 'Carcassonne', 'Toulouse'], []]],
        ],
      ])
    })

    it('counts the cities, the proofs and the deductions apart, and the sources once each', () => {
      const index = indexOf([
        city('1', 'Knin', { testimonies: [held(SISIC, 'Croatie'), held(DEVIC, 'Croatie')] }),
        city('2', 'Split', { testimonies: [held(SISIC, 'Croatie', true)] }),
      ])
      expect(index.counters).toEqual({ cities: 2, proofs: 2, deductions: 1, sources: 2 })
    })
  })

  describe('variants', () => {
    it('splits as deep as the volume asks, a vassal over the limit opening on its own vassals', () => {
      const index = indexOf(
        [PARIS, TOULOUSE, CARCASSONNE, ALBI, city('5', 'Limoux', { chain: [reading([3, 2, 1])] })],
        2
      )
      expect(index.sovereigns.map(outline)).toEqual([
        [
          'royaume de France',
          5,
          ['Paris'],
          [
            [
              'comté de Toulouse',
              4,
              ['Albi', 'Toulouse'],
              [['vicomté de Carcassonne', 2, ['Carcassonne', 'Limoux'], []]],
            ],
          ],
        ],
      ])
    })

    it('orders the sovereigns and the vassals by their number of cities, then by name', () => {
      const venice = city('9', 'Venise', { chain: [reading([4])] })
      const index = indexOf([venice, PARIS, ALBI])
      expect(index.sovereigns.map(({ name }) => name)).toEqual([
        'royaume de France',
        'république de Venise',
      ])
    })

    // Never presented as a sovereign: a chain that stops short is listed apart, under its last title.
    it.each(['unknown', 'loop'] as const)(
      'lists apart a city whose chain ends as %s, under its last title',
      (end) => {
        const foix = city('7', 'Foix', { chain: [reading([5], end)] })
        const index = indexOf([PARIS, foix])
        expect(index.unplaced.map(outline)).toEqual([['comté de Foix', 1, ['Foix'], []]])
        expect(index.sovereigns.map(({ name }) => name)).toEqual(['royaume de France'])
      }
    )

    it('files a city of several readings under the first, and marks it', () => {
      const disputed = city('8', 'Narbonne', { chain: [reading([2, 1]), reading([4])] })
      const index = indexOf([disputed])
      expect(index.sovereigns.map(({ name }) => name)).toEqual(['royaume de France'])
      expect(index.sovereigns[0]?.pages[0]?.items[0]?.divergent).toBe(true)
    })

    it('orders two sovereigns of as many cities by name', () => {
      const index = indexOf([city('9', 'Venise', { chain: [reading([4])] }), PARIS])
      expect(index.sovereigns.map(({ name }) => name)).toEqual([
        'république de Venise',
        'royaume de France',
      ])
    })

    // Review QUAL-001: a deduction set against a proof is a contradiction no source makes.
    it('reads no contradiction between a holder read and another taken from the district', () => {
      const knin = city('1', 'Knin', {
        testimonies: [held(SISIC, 'Croatie'), held(DEVIC, 'Venise', true)],
      })
      expect(indexOf([knin]).contradictions).toEqual([])
    })

    // Review QUAL-002: one holder written by its number, by its Wikidata id or by its name is one reading.
    it('reads one territory as one holder, written by its number, its Wikidata id or its name', () => {
      const paris = city('1', 'Paris', {
        testimonies: [
          written({ name: 'France', wikidata: null, territory: 1 }),
          written({ name: 'Francia', wikidata: 'Q1' }),
          written({ name: 'royaume de France', wikidata: null }),
        ],
      })
      expect(indexOf([paris]).contradictions).toEqual([])
    })

    it('lists the capitals, then the large cities, by name — never an ordinary city', () => {
      const index = indexOf([ALBI, TOULOUSE, PARIS, city('6', 'Aix', { importance: 'large-city' })])
      expect(index.major.map(({ name }) => name.fr)).toEqual(['Paris', 'Aix', 'Toulouse'])
    })

    it('lists a city the sources give to two holders, each reading with its sources', () => {
      const knin = city('1', 'Knin', {
        testimonies: [held(SISIC, 'Croatie'), held(DEVIC, 'Venise'), held(DEVIC, 'Croatie')],
      })
      const index = indexOf([knin, PARIS])
      expect(index.contradictions.map(({ name, readings }) => [name.fr, readings])).toEqual([
        [
          'Knin',
          [
            { holder: 'Croatie', sources: ['12', '30'] },
            { holder: 'Venise', sources: ['30'] },
          ],
        ],
      ])
    })

    it('reads one holder under one Wikidata id as one, whatever the name written', () => {
      const index = indexOf([city('1', 'Knin', { testimonies: [one('Croatie'), one('Hrvatska')] })])
      expect(index.contradictions).toEqual([])
    })

    it('marks as deduced a city whose holder was only ever taken from its district', () => {
      const lines = indexOf([
        city('1', 'Split', { testimonies: [held(SISIC, 'Croatie', true)] }),
        city('2', 'Knin', { testimonies: [held(SISIC, 'Croatie', true), held(DEVIC, 'Croatie')] }),
        city('3', 'Zadar'),
      ]).noHolder.flatMap(({ items }) => items)
      expect(lines.map(({ name, deduced }) => [name.fr, deduced])).toEqual([
        ['Knin', false],
        ['Split', true],
        ['Zadar', false],
      ])
    })
  })

  describe('managed errors', () => {
    it('lists apart a city whose sheet names no title, under no sovereign', () => {
      const index = indexOf([city('1', 'Knin'), PARIS])
      expect(index.noHolder.flatMap(({ items }) => items.map(({ name }) => name.fr))).toEqual([
        'Knin',
      ])
      expect(index.sovereigns[0]?.cities).toBe(1)
    })

    it('refuses a chain whose step is a territory the register lacks, naming the sheet', () => {
      const lost = city('77', 'Ys', { chain: [reading([99])] })
      expect(() => indexOf([lost])).toThrow(/city sheet 77.*territory 99.*the register lacks/)
    })

    it('names the step the register lacks by the name the export gave it', () => {
      const bare = city('78', 'Ys', {
        chain: [
          {
            territories: [{ territory: 98, name: 'sans terre', wikidata: null, via: null }],
            end: 'sovereign',
          },
        ],
      })
      expect(() => indexOf([bare])).toThrow(/city sheet 78.*« sans terre ».*territory 98/)
    })
  })

  describe('unmanaged errors', () => {
    it('refuses a chain with no territory, which the format never writes', () => {
      const empty = city('79', 'Ys', { chain: [{ territories: [], end: 'sovereign' }] })
      expect(() => indexOf([empty])).toThrow('city sheet 79: a chain with no territory')
    })

    it('refuses a page of no line, as the paging does', () => {
      expect(() => indexOf([PARIS], 0)).toThrow(RangeError)
    })
  })

  describe('edge cases', () => {
    it('indexes a year with no city', () => {
      expect(indexOf([])).toEqual({
        year: 1100,
        counters: { cities: 0, proofs: 0, deductions: 0, sources: 0 },
        major: [],
        sovereigns: [],
        unplaced: [],
        noHolder: [],
        contradictions: [],
      })
    })

    it('gives two cities of one name two anchors', () => {
      const index = indexOf([city('4', 'Saint-Martin'), city('5', 'Saint-Martin')])
      const anchors = index.noHolder.flatMap(({ items }) => items.map(({ anchor }) => anchor))
      expect(anchors).toEqual(['saint-martin-4', 'saint-martin-5'])
    })

    // A territory over the limit that holds every city itself cannot be split: its pages are cut by the alphabet.
    it('cuts by the alphabet a territory over the limit that has no vassal', () => {
      const cities = ['Agde', 'Albi', 'Bar', 'Caen'].map((name, at) =>
        city(String(at + 10), name, { chain: [reading([1])] })
      )
      const [france] = indexOf(cities, 2).sovereigns
      expect(france?.pages.map(({ from, to }) => [from, to])).toEqual([
        ['Agde', 'Albi'],
        ['Bar', 'Caen'],
      ])
    })

    it('holds 200 cities a page unless told', () => {
      const cities = Array.from({ length: 201 }, (_, at) =>
        city(String(at + 100), `A${String(at).padStart(3, '0')}`, { chain: [reading([1])] })
      )
      const index = citiesIndex({ year: 1100, cities, territories: TERRITORIES, slug: slugOf })
      expect(index.sovereigns[0]?.pages.map(({ items }) => items.length)).toEqual([200, 1])
    })

    it('loses no city, whatever the split', () => {
      const cities = [
        PARIS,
        TOULOUSE,
        CARCASSONNE,
        ALBI,
        city('7', 'Foix', { chain: [reading([5], 'unknown')] }),
        city('8', 'Ys'),
      ]
      for (const limit of [1, 2, 3, 200]) {
        const index = indexOf(cities, limit)
        const filed =
          [...index.sovereigns, ...index.unplaced].reduce(
            (sum, node) => sum + filedUnder(node),
            0
          ) + index.noHolder.reduce((sum, { items }) => sum + items.length, 0)
        expect(filed).toBe(cities.length)
      }
    })
  })
})
