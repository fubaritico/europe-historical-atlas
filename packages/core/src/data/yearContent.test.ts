import { describe, expect, it } from 'vitest'

import { isAssetError } from './assetError'
import { CONTENT_FORMAT_VERSION } from './contentFormat'
import {
  YEAR_CONTENT_VERSION,
  joinSpans,
  joinYear,
  parseContentLinks,
  parseContentRegister,
  parseContentSources,
  sheetsOfYear,
  splitContent,
} from './yearContent'

import type {
  ContentCity,
  ContentFile,
  ContentHierarchy,
  ContentSource,
  ContentTestimony,
  RegisteredSource,
} from './contentFormat'
import type { HistoricalDate } from '../time/historicalDate'

const BURINGH: ContentSource = {
  id: '4',
  title: 'Buringh 2021',
  author: 'Eltjo Buringh',
  url: null,
}
const SISIC: ContentSource = { id: '12', title: 'Povijest Hrvata', author: 'Šišić', url: null }
const ANNALS: ContentSource = { id: 'annals', title: 'Annales', author: null, url: null }

/** A source of which the register knows no more than a testimony shows. */
const bare = (source: ContentSource): RegisteredSource => ({
  ...source,
  publisher: null,
  editionYear: null,
  kind: null,
  licence: null,
  copyOf: [],
})

const instant = (year: number): HistoricalDate => ({
  kind: 'instant',
  at: { year, month: null, day: null, calendar: null, circa: false, margin: null },
})

const between = (from: number, to: number): HistoricalDate => ({
  kind: 'interval',
  from: { year: from, month: null, day: null, calendar: null, circa: false, margin: null },
  to: { year: to, month: null, day: null, calendar: null, circa: false, margin: null },
})

const population = (source: ContentSource, count: number): ContentTestimony => ({
  source,
  where: 'p. 12',
  quotation: null,
  subject: 'population',
  population: count,
})

const held = (source: ContentSource, name: string): ContentTestimony => ({
  source,
  where: null,
  quotation: 'regnum Croatiae',
  subject: 'holder',
  holder: { name, wikidata: null },
  byDistrict: true,
})

const city = (id: string, date: HistoricalDate, testimonies: ContentTestimony[]): ContentCity => ({
  id,
  place: {
    id: `p${id}`,
    name: { fr: `Ville ${id}`, en: null },
    lon: 16.2,
    lat: 44.04,
    wikidata: null,
    existsFrom: null,
    existsTo: null,
  },
  periodName: null,
  date,
  importance: 'capital',
  reasons: [],
  testimonies,
  holder: null,
  chain: null,
  communities: [],
  showInAtlas: false,
})

const KNIN_1100 = city('1', instant(1100), [held(SISIC, 'Croatie'), population(BURINGH, 2000)])
const SPLIT_1100 = city('2', instant(1100), [held(SISIC, 'Venise')])
const KNIN_1200 = city('3', instant(1200), [population(BURINGH, 2500)])

const EXPORT: ContentFile = {
  version: CONTENT_FORMAT_VERSION,
  events: [],
  cities: [KNIN_1100, KNIN_1200, SPLIT_1100],
  territories: [{ id: 7, name: 'Croatie', wikidata: 'Q224' }],
}

/** The count answering to the duke, read in Šišić; the duke's homage to the king, entered before its source. */
const HIERARCHY: ContentHierarchy = {
  titles: [
    { id: '30', name: 'roi', wikidata: null },
    { id: '10', name: 'comte', wikidata: null, territory: 7, kind: 'county' },
    { id: '20', name: 'duc', wikidata: 'Q2' },
  ],
  links: [
    {
      id: '12',
      vassal: '20',
      suzerain: '30',
      nature: 'homage',
      date: between(1084, 1112),
      lines: [],
    },
    {
      id: '3',
      vassal: '10',
      suzerain: '20',
      nature: 'effective',
      date: instant(1100),
      lines: [{ source: '12', where: 'p. 4', quotation: 'comes', asWritten: null }],
    },
  ],
}

/**
 * What a read throws, said as the kind of failure it is.
 * @param read - the read
 * @returns `asset` for an asset error naming its file, else what was thrown
 */
const refusal = (read: () => unknown): unknown => {
  try {
    read()
  } catch (error: unknown) {
    return isAssetError(error) ? 'asset' : error
  }
  return 'read'
}

/** A split as its files are read back: through JSON, as the disk and the network hand them. */
const throughJson = (value: unknown): unknown => JSON.parse(JSON.stringify(value))

describe('yearContent', () => {
  describe('happy path', () => {
    it('cuts an export into a register, the sources once each, and a file a year', () => {
      const split = splitContent(EXPORT)
      expect(split.register).toEqual({
        version: YEAR_CONTENT_VERSION,
        years: [1100, 1200],
        territories: EXPORT.territories,
      })
      expect(split.sources.sources).toEqual([BURINGH, SISIC].map(bare))
      expect(split.years.map(({ year, cities }) => [year, cities.map(({ id }) => id)])).toEqual([
        [1100, ['1', '2']],
        [1200, ['3']],
      ])
    })

    it('names a testimony’s source by its id in a year’s file', () => {
      const [first] = splitContent(EXPORT).years
      expect(first?.cities[0]?.testimonies.map(({ source }) => source)).toEqual(['12', '4'])
    })

    // The guard of the whole cut: nothing a reader of a year had is lost on the way through the files.
    it('gives back a year’s sheets as the export held them', () => {
      const split = splitContent(EXPORT)
      const sources = parseContentSources(throughJson(split.sources), 'sources.json')
      const read = split.years.map((year) => joinYear(throughJson(year), sources, 'a year'))
      expect(read).toEqual([[KNIN_1100, SPLIT_1100], [KNIN_1200]])
    })

    // CMS-676: the links with the sources that say them, in a file of their own.
    it('writes the links and their titles by id, and reads them back', () => {
      const split = splitContent({ ...EXPORT, hierarchy: HIERARCHY })
      expect(split.links.links.map(({ id }) => id)).toEqual(['3', '12'])
      expect(split.links.titles.map(({ id }) => id)).toEqual(['10', '20', '30'])
      expect(parseContentLinks(throughJson(split.links), split.sources, 'links.json')).toEqual(
        split.links
      )
    })

    it('reads the register back', () => {
      const { register } = splitContent(EXPORT)
      expect(parseContentRegister(throughJson(register), 'register.json')).toEqual(register)
    })
  })

  describe('variants', () => {
    it('orders the sources by id, numbers as numbers and before names', () => {
      const cities = [
        city('1', instant(1100), [held(ANNALS, 'x'), held(SISIC, 'x'), held(BURINGH, 'x')]),
      ]
      const { sources } = splitContent({ ...EXPORT, cities })
      expect(sources.sources.map(({ id }) => id)).toEqual(['4', '12', 'annals'])
    })

    // The Cartographer shows a year's cities by `dateCoversYear`. A sheet over several years is in no year's file:
    // filed under the year it begins in, the map of a year between two files (1150 here) would lose it.
    it('keeps a sheet over several years apart, and shows it in every year its date covers', () => {
      const long = city('9', between(1100, 1250), [held(SISIC, 'Croatie')])
      const split = splitContent({ ...EXPORT, cities: [long, KNIN_1200] })
      expect(split.register.years).toEqual([1200])
      expect(split.spans.cities.map(({ id }) => id)).toEqual(['9'])
      const spans = joinSpans(throughJson(split.spans), split.sources, 'spans.json')
      const shown = (year: number, ofYear: ContentCity[]) =>
        sheetsOfYear(ofYear, spans, year).map(({ id }) => id)
      expect(shown(1150, [])).toEqual(['9'])
      expect(shown(1200, [KNIN_1200])).toEqual(['3', '9'])
      expect(shown(1300, [])).toEqual([])
    })

    it('files an interval inside one year with that year', () => {
      const split = splitContent({ ...EXPORT, cities: [city('6', between(1100, 1100), [])] })
      expect([split.register.years, split.spans.cities]).toEqual([[1100], []])
    })

    // CMS-676: the base's sources, all of them, with what their own page says — and a testimony read back still
    // shows its source as the sheets' schema knows it.
    it('writes the base’s sources when the export read them, those no sheet names too', () => {
      const atlas: RegisteredSource = {
        id: '30',
        title: 'Atlas',
        author: null,
        url: null,
        publisher: 'Perthes',
        editionYear: 1880,
        kind: 'historian-atlas',
        licence: 'public-domain',
        copyOf: [],
      }
      const sisic: RegisteredSource = { ...bare(SISIC), kind: 'scholarly', copyOf: ['30'] }
      const split = splitContent({ ...EXPORT, sources: [atlas, sisic, bare(BURINGH)] })
      expect(split.sources.sources).toEqual([bare(BURINGH), sisic, atlas])
      const sources = parseContentSources(throughJson(split.sources), 'sources.json')
      expect(joinYear(throughJson(split.years[0]), sources, 'y')).toEqual([KNIN_1100, SPLIT_1100])
    })

    it('reads a link a source says answers to no one', () => {
      const sovereign = { ...HIERARCHY.links[0], suzerain: null }
      const file = { version: YEAR_CONTENT_VERSION, titles: HIERARCHY.titles, links: [sovereign] }
      const { sources } = splitContent(EXPORT)
      expect(parseContentLinks(file, sources, 'links.json').links[0]?.suzerain).toBeNull()
    })

    it('reads an export without territories as a register with none', () => {
      const { territories: _none, ...bare } = EXPORT
      expect(splitContent(bare).register.territories).toEqual([])
    })
  })

  describe('managed errors', () => {
    it('refuses a year whose testimony names a source the sources lack, naming the sheet and the id', () => {
      const [year] = splitContent(EXPORT).years
      const sources = { version: YEAR_CONTENT_VERSION, sources: [bare(BURINGH)] }
      expect(() => joinYear(throughJson(year), sources, 'years/1100.json')).toThrow(
        /years\/1100\.json.*cities\[0\].*"12".*sources\.json lacks/
      )
      expect(refusal(() => joinYear(throughJson(year), sources, 'years/1100.json'))).toBe('asset')
    })

    it('refuses a link naming a title the file lacks, naming the link and the title', () => {
      const split = splitContent({ ...EXPORT, hierarchy: HIERARCHY })
      const file = { ...split.links, titles: split.links.titles.slice(0, 2) }
      const read = () => parseContentLinks(throughJson(file), split.sources, 'links.json')
      expect(read).toThrow(/links\.json.*link "12".*title "30".*the file lacks/)
      expect(refusal(read)).toBe('asset')
    })

    it('refuses a link naming a vassal the file lacks', () => {
      const split = splitContent({ ...EXPORT, hierarchy: HIERARCHY })
      const file = { ...split.links, titles: split.links.titles.slice(1) }
      const read = () => parseContentLinks(throughJson(file), split.sources, 'links.json')
      expect(read).toThrow(/link "3".*title "10".*the file lacks/)
    })

    it('refuses a link whose line names a source the sources lack, naming the link and the id', () => {
      const split = splitContent({ ...EXPORT, hierarchy: HIERARCHY })
      const sources = { version: YEAR_CONTENT_VERSION, sources: [bare(BURINGH)] }
      const read = () => parseContentLinks(throughJson(split.links), sources, 'links.json')
      expect(read).toThrow(/link "3".*source "12".*sources\.json lacks/)
      expect(refusal(read)).toBe('asset')
    })

    it('refuses a link of a nature the format does not know', () => {
      const split = splitContent({ ...EXPORT, hierarchy: HIERARCHY })
      const file = { ...split.links, links: [{ ...split.links.links[0], nature: 'alliance' }] }
      expect(refusal(() => parseContentLinks(file, split.sources, 'links.json'))).toBe('asset')
    })

    it('refuses a file of another version', () => {
      const split = splitContent(EXPORT)
      expect(refusal(() => parseContentRegister({ ...split.register, version: 10 }, 'r'))).toBe(
        'asset'
      )
      expect(refusal(() => parseContentSources({ ...split.sources, version: 10 }, 's'))).toBe(
        'asset'
      )
      expect(refusal(() => joinYear({ ...split.years[0], version: 10 }, split.sources, 'y'))).toBe(
        'asset'
      )
      expect(
        refusal(() => parseContentLinks({ ...split.links, version: 12 }, split.sources, 'l'))
      ).toBe('asset')
    })

    // The envelope reads the sources' ids only: the sheet's own fields are checked once joined, by the sheets' schema.
    it('refuses a year whose sheet is not a city sheet, once its sources are written in', () => {
      const [year] = splitContent(EXPORT).years
      const broken = { ...year, cities: [{ ...year?.cities[0], importance: 'huge' }] }
      expect(() => joinYear(throughJson(broken), splitContent(EXPORT).sources, 'y')).toThrow(
        /importance/
      )
    })
  })

  describe('unmanaged errors', () => {
    it('refuses what is not a file at all', () => {
      const { sources } = splitContent(EXPORT)
      expect(refusal(() => joinYear(null, sources, 'y'))).toBe('asset')
      expect(refusal(() => parseContentRegister('register', 'r'))).toBe('asset')
      expect(refusal(() => parseContentSources([], 's'))).toBe('asset')
      expect(refusal(() => parseContentLinks(null, sources, 'l'))).toBe('asset')
    })
  })

  describe('edge cases', () => {
    it('cuts an export with no city into no year and no source', () => {
      const split = splitContent({ ...EXPORT, cities: [] })
      expect([split.register.years, split.sources.sources, split.years]).toEqual([[], [], []])
      expect(joinSpans(throughJson(split.spans), split.sources, 'spans.json')).toEqual([])
    })

    it('writes no link and no title for an export that carries none', () => {
      const { links, sources } = splitContent(EXPORT)
      expect([links.titles, links.links]).toEqual([[], []])
      expect(parseContentLinks(throughJson(links), sources, 'links.json')).toEqual(links)
    })

    it('reads a year with no sheet', () => {
      const empty = { version: YEAR_CONTENT_VERSION, year: 1500, cities: [] }
      expect(joinYear(empty, splitContent(EXPORT).sources, 'y')).toEqual([])
    })

    it('keeps a sheet with no testimony, and counts no source for it', () => {
      const split = splitContent({ ...EXPORT, cities: [city('5', instant(1000), [])] })
      expect(split.sources.sources).toEqual([])
      expect(joinYear(throughJson(split.years[0]), split.sources, 'y')).toHaveLength(1)
    })
  })
})
