/**
 * What the pages of sources are made from, read at the build (ATLAS-678): the export of the base cut a file a year
 * (`core/data/yearContent`), the years whose map is online, and the index computed from them (`core/content`). Server
 * only — the loaders of the pages call it while React Router renders them; nothing of it reaches the browser but what
 * a loader hands its page.
 */

import { readFileSync } from 'node:fs'
import path from 'node:path'

import { slugOf, uniqueAddresses } from '@europe-historical-atlas/core/content/addressOf'
import { alphabetPages } from '@europe-historical-atlas/core/content/alphabetPages'
import { stackOfDates } from '@europe-historical-atlas/core/content/dateStates'
import { citiesIndex } from '@europe-historical-atlas/core/content/sourcesIndex'
import { linksPages, vassalsIndex } from '@europe-historical-atlas/core/content/vassalsIndex'
import { worksIndex, worksOf } from '@europe-historical-atlas/core/content/worksIndex'
import {
  joinSpans,
  joinYear,
  parseContentElements,
  parseContentRegister,
  parseContentSources,
  sheetsOfYear,
} from '@europe-historical-atlas/core/data/yearContent'

import type { StackDate } from '@europe-historical-atlas/core/content/dateStates'
import type { CitiesIndex, CityPages } from '@europe-historical-atlas/core/content/sourcesIndex'
import type { LinksPage } from '@europe-historical-atlas/core/content/vassalsIndex'
import type { Work, WorksIndex } from '@europe-historical-atlas/core/content/worksIndex'
import type {
  ContentCity,
  RegisteredSource,
} from '@europe-historical-atlas/core/data/contentFormat'
import type { ContentSources } from '@europe-historical-atlas/core/data/yearContent'

/** The centuries the atlas is to show: one map a century, at the year that closes it — 100 to 2000. */
export const CENTURIES: readonly number[] = Array.from({ length: 20 }, (_, at) => (at + 1) * 100)

/** A year's sources, indexed. */
export interface YearSources {
  /** Its city sheets, by id — a line of the index is unfolded on its sheet's testimonies. */
  readonly sheets: ReadonlyMap<string, ContentCity>
  /** Its cities, indexed. */
  readonly index: CitiesIndex
  /** Its bibliography. */
  readonly works: WorksIndex
  /** The cities its sources give to two holders, in pages. */
  readonly contradictions: CityPages
  /** Who answers to whom that year: the links that hold in it, by the territory answered to, in pages. */
  readonly vassals: readonly LinksPage[]
}

/** Everything the pages of sources read. */
export interface SourcesData {
  /** The stack of dates, each with its state and its number of city sheets. */
  readonly stack: readonly StackDate[]
  /** The years whose map is online, ascending — those that have pages. */
  readonly published: readonly number[]
  /**
   * A territory's address — the same in every year. Throws for a territory the register lacks.
   * @param territory - its number in the CMS
   * @returns the address
   */
  readonly addressOf: (territory: number) => string
  /**
   * A source of the register, by its id. Throws for a source the register lacks.
   * @param id - the source's id
   * @returns the source
   */
  readonly sourceOf: (id: string) => RegisteredSource
  /** Every work of the register: a source, or an encyclopaedia's site with its articles. */
  readonly works: readonly Work[]
  /**
   * The work a page's address names.
   * @param address - the last part of the work's page's address
   * @returns the work, or `null` when the address names none
   */
  readonly workAt: (address: string) => Work | null
  /**
   * A year's sources, indexed — computed once, at the first page that asks.
   * @param year - the year
   * @returns its sheets, its index, its bibliography, its contradictions and its links
   */
  readonly year: (year: number) => YearSources
}

/**
 * Read one of the export's files.
 * @param file - its path
 * @returns its parsed JSON, of no known shape
 */
function readJson(file: string): unknown {
  return JSON.parse(readFileSync(file, 'utf8'))
}

/**
 * The years whose map is online, as the atlas's own list of years says them.
 * @param file - `years/index.json`
 * @returns the years, ascending
 * @throws {Error} when the file does not hold a list of whole years
 */
function publishedYears(file: string): number[] {
  const years = (readJson(file) as { years?: unknown } | null)?.years
  if (!Array.isArray(years) || !years.every((year) => Number.isInteger(year)))
    throw new Error(`[site] ${file}: no list of years`)
  return [...(years as number[])].sort((a, b) => a - b)
}

/**
 * The reader of a year's city sheets, each year read once.
 * @param years - the years that have a file
 * @param sources - the register of sources
 * @param spans - the sheets over several years
 * @param content - where a file of the export is
 * @returns the reader: a year's sheets, none for a year that has no file nor sheet over several years
 */
function yearSheets(
  years: readonly number[],
  sources: ContentSources,
  spans: readonly ContentCity[],
  content: (name: string) => string
): (year: number) => ContentCity[] {
  const read = new Map<number, ContentCity[]>()
  return (year) => {
    const known = read.get(year)
    if (known !== undefined) return known
    const name = `years/${String(year)}.json`
    const ofYear = years.includes(year) ? joinYear(readJson(content(name)), sources, name) : []
    const sheets = sheetsOfYear(ofYear, spans, year)
    read.set(year, sheets)
    return sheets
  }
}

/**
 * A record of the register, by its key.
 * @param records - the records, by key
 * @param key - the key
 * @param what - what kind of record it is, for the error
 * @returns the record
 * @throws {Error} when the register has none under that key
 */
function found<T>(records: ReadonlyMap<string, T>, key: string, what: string): T {
  const record = records.get(key)
  if (record === undefined) throw new Error(`[site] the register has no ${what} ${key}`)
  return record
}

/**
 * Read what the pages of sources are made from.
 * @param publicDir - the atlas's `public/` folder: the export under `content/`, the maps under `years/`
 * @param limit - the most lines a page of any list holds — cities, contradictions, links —, the index's own
 *   (`PAGE_LIMIT`) when absent
 * @returns the data, each year indexed when first asked
 * @throws an asset error of the content when a file of the export is not of the format this code reads
 */
export function readSourcesData(publicDir: string, limit?: number): SourcesData {
  const content = (name: string): string => path.join(publicDir, 'content', name)
  const register = parseContentRegister(readJson(content('register.json')), 'register.json')
  const sources = parseContentSources(readJson(content('sources.json')), 'sources.json')
  const spans = joinSpans(readJson(content('spans.json')), sources, 'spans.json')
  const elementsJson = readJson(content('elements.json'))
  const { elements } = parseContentElements(elementsJson, register, sources, 'elements.json')
  const registered = new Map(sources.sources.map((source) => [source.id, source]))
  const published = publishedYears(path.join(publicDir, 'years', 'index.json'))
  const { works, bySource } = worksOf(sources.sources)
  const byAddress = new Map(works.map((work) => [work.address, work]))
  const addresses = uniqueAddresses(
    register.territories.map(({ id, name }) => ({ key: String(id), name }))
  )
  const sheetsOf = yearSheets(register.years, sources, spans, content)
  const indexed = new Map<number, YearSources>()

  return {
    stack: stackOfDates({
      centuries: CENTURIES,
      cities: new Map(register.years.map((year) => [year, sheetsOf(year).length])),
      published: new Set(published),
    }),
    published,
    works,
    workAt: (address) => byAddress.get(address) ?? null,
    addressOf: (territory) => found(addresses, String(territory), 'territory'),
    sourceOf: (id) => found(registered, id, 'source'),
    year: (year) => {
      const known = indexed.get(year)
      if (known !== undefined) return known
      const cities = sheetsOf(year)
      const index = citiesIndex({
        year,
        cities,
        territories: register.territories,
        slug: slugOf,
        ...(limit === undefined ? {} : { limit }),
      })
      const made: YearSources = {
        sheets: new Map(cities.map((city) => [city.id, city])),
        index,
        contradictions: alphabetPages(index.contradictions, ({ name }) => name.fr, limit),
        works: worksIndex(cities, bySource),
        vassals: linksPages(vassalsIndex(elements, register.territories, year), limit),
      }
      indexed.set(year, made)
      return made
    },
  }
}

/**
 * Where the atlas's `public/` folder is from the site's own folder, where its build and its dev server run (`pnpm`
 * runs a package's script from the package). Read from the working folder, not from this file's own place: React
 * Router bundles this module into its server build, which moves it.
 */
const ATLAS_PUBLIC = path.resolve(process.cwd(), '../atlas/public')

/** The data read once for the whole build. */
let whole: SourcesData | undefined

/**
 * The site's sources, read once: every loader and the list of pages to render share one reading. The one place the
 * build's folder and the reading meet — everything under it takes its data as an argument.
 * @returns the data
 */
export function siteSources(): SourcesData {
  whole ??= readSourcesData(ATLAS_PUBLIC)
  return whole
}
