/**
 * A small export written to a folder, for the suites of the pages of sources: the files `core/data/yearContent` cuts,
 * and the atlas's list of years online — so a suite reads them as the build does, through `readSourcesData`.
 *
 * 1100, online: Paris (the king's own, a capital), Toulouse and Albi (the count's), Carcassonne (the viscount's, under
 * the count), Foix (a count no element places), Ys (no holder). 1500, not online: one city. Two « sous l'autorité de »
 * elements hold from 1090 to 1110: the viscounty under the county, read in Devic, its viscount named; the county's homage
 * to the kingdom, entered before its source.
 */

import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'

import { CONTENT_FORMAT_VERSION } from '@europe-historical-atlas/core/data/contentFormat'
import { splitContent } from '@europe-historical-atlas/core/data/yearContent'

import type {
  ContentAuthorityElement,
  ContentChainReading,
  ContentCity,
  ContentSource,
  ContentTestimony,
} from '@europe-historical-atlas/core/data/contentFormat'
import type { ChainEnd } from '@europe-historical-atlas/core/data/hierarchyChain'
import type { HistoricalMoment } from '@europe-historical-atlas/core/time/historicalDate'

/** Devic and Vaissète's history of Languedoc, a scholars' work. */
export const DEVIC: ContentSource = {
  id: '30',
  title: 'Histoire générale de Languedoc',
  author: 'Claude Devic',
  url: null,
}

/** A chronicle, read for Paris. */
export const SUGER: ContentSource = { id: '5', title: 'Vita Ludovici', author: 'Suger', url: null }

/**
 * A year alone, as a date's end.
 * @param year - the year
 * @returns the moment
 */
function moment(year: number): HistoricalMoment {
  return { year, month: null, day: null, calendar: null, circa: false, margin: null }
}

/** What the register of sources says of a source nothing more is known of. */
const UNSAID = { publisher: null, editionYear: null, licence: null, copyOf: [] }

/** The element each territory of the sample is reached by from the one below: the county by 1, the kingdom by 2. */
const REACHED_BY: ReadonlyMap<number, string> = new Map([
  [2, '1'],
  [1, '2'],
])

/**
 * A reading of a chain, by its territories from the city's own up.
 * @param territories - the territories' numbers
 * @param end - why it stops
 * @returns the reading
 */
function reading(territories: readonly number[], end: ChainEnd = 'sovereign'): ContentChainReading {
  return {
    territories: territories.map((territory, at) => ({
      territory,
      name: `territoire ${String(territory)}`,
      wikidata: null,
      via: at === 0 ? null : (REACHED_BY.get(territory) ?? null),
    })),
    end,
  }
}

/**
 * A testimony giving a city to a holder.
 * @param source - the source
 * @param holder - the holder's name
 * @param byDistrict - whether it is taken from the city's district
 * @returns the testimony
 */
function held(source: ContentSource, holder: string, byDistrict = false): ContentTestimony {
  return {
    source,
    where: 'p. 12',
    quotation: byDistrict ? null : 'in comitatu Tolosano',
    subject: 'holder',
    holder: { name: holder, wikidata: null },
    ...(byDistrict ? { byDistrict: true as const } : {}),
  }
}

/** What the sample says of a city. */
interface Sheet {
  /** Its year. */
  year?: number
  /** Its chain. */
  chain?: ContentChainReading[]
  /** Its testimonies. */
  testimonies?: ContentTestimony[]
  /** Whether it is a capital. */
  capital?: boolean
}

/**
 * A city sheet.
 * @param id - its id
 * @param name - its French name
 * @param sheet - its year, its chain, its testimonies
 * @returns the sheet
 */
function city(id: string, name: string, sheet: Sheet = {}): ContentCity {
  return {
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
      at: moment(sheet.year ?? 1100),
    },
    importance: sheet.capital === true ? 'capital' : 'city',
    reasons: [],
    testimonies: sheet.testimonies ?? [],
    holder: null,
    person: null,
    chain: sheet.chain ?? null,
    communities: [],
    showInAtlas: false,
  }
}

/** The sample's city sheets. */
export const SAMPLE_CITIES: readonly ContentCity[] = [
  city('1', 'Paris', {
    chain: [reading([1])],
    capital: true,
    testimonies: [held(SUGER, 'France')],
  }),
  city('2', 'Toulouse', { chain: [reading([2, 1])], testimonies: [held(DEVIC, 'Toulouse')] }),
  city('3', 'Albi', { chain: [reading([2, 1])], testimonies: [held(DEVIC, 'Toulouse', true)] }),
  city('4', 'Carcassonne', {
    chain: [reading([3, 2, 1])],
    testimonies: [held(DEVIC, 'Carcassonne'), held(SUGER, 'Toulouse')],
  }),
  city('5', 'Foix', { chain: [reading([5], 'unknown')] }),
  city('6', 'Ys'),
  city('7', 'Roskilde', { year: 1500 }),
]

/**
 * The sample's elements: the viscounty under the county, read in Devic, its viscount named; the county's homage to the
 * kingdom, without a source.
 */
const SAMPLE_ELEMENTS: ContentAuthorityElement[] = [
  {
    id: '1',
    territory: 3,
    answersTo: 'suzerain',
    suzerain: 2,
    nature: 'effective',
    date: { kind: 'interval', from: moment(1090), to: moment(1110) },
    persons: [{ name: 'Bernard Aton IV', wikidata: null }],
    lines: [{ source: '30', where: 'p. 40', quotation: 'hominium fecit', asWritten: null }],
  },
  {
    id: '2',
    territory: 2,
    answersTo: 'suzerain',
    suzerain: 1,
    nature: 'homage',
    date: { kind: 'interval', from: moment(1090), to: moment(1110) },
    persons: [],
    lines: [],
  },
]

/**
 * Write the sample to a new folder shaped as the atlas's `public/`.
 * @param published - the years whose map is online
 * @param options - how the sample is written
 * @param options.filed - whether its sources are filed under a kind (Devic a scholars' work, Suger a document of the
 *   time) — unfiled when absent, as a base whose sources nobody sorted yet
 * @returns the folder's path
 */
export function writeSampleExport(
  published: readonly number[] = [1100],
  options: { filed: boolean } = { filed: false }
): string {
  const dir = mkdtempSync(path.join(tmpdir(), 'site-sources-'))
  const split = splitContent({
    version: CONTENT_FORMAT_VERSION,
    events: [],
    cities: [...SAMPLE_CITIES],
    elements: SAMPLE_ELEMENTS,
    ...(options.filed
      ? {
          sources: [
            { ...DEVIC, ...UNSAID, kind: 'scholarly' as const },
            { ...SUGER, ...UNSAID, kind: 'primary' as const },
          ],
        }
      : {}),
    territories: [
      { id: 1, name: 'royaume de France', wikidata: null },
      { id: 2, name: 'comté de Toulouse', wikidata: null },
      { id: 3, name: 'vicomté de Carcassonne', wikidata: null },
      { id: 5, name: 'comté de Foix', wikidata: null },
    ],
  })
  const write = (name: string, value: unknown): void => {
    const file = path.join(dir, name)
    mkdirSync(path.dirname(file), { recursive: true })
    writeFileSync(file, JSON.stringify(value))
  }
  write('content/register.json', split.register)
  write('content/sources.json', split.sources)
  write('content/spans.json', split.spans)
  write('content/elements.json', split.elements)
  for (const year of split.years) write(`content/years/${String(year.year)}.json`, year)
  write('years/index.json', { version: 1, years: published })
  return dir
}
