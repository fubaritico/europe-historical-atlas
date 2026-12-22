/**
 * Where a reader of one year — the Cartographer — reads the contribution's city sheets, from the export cut a file a
 * year (CMS-676, `yearContent`).
 *
 * A port, so the Cartographer's loading is driven by a stub in its tests, and a fetch-backed implementation that reads
 * the static files the export writes into the atlas's `public/content/`.
 */

import { fetchWithin } from '../utils/fetchWithin'

import { httpError } from './assetError'
import {
  joinSpans,
  joinYear,
  parseContentElements,
  parseContentRegister,
  parseContentSources,
  sheetsOfYear,
} from './yearContent'

import type { ContentAuthorityElement, ContentCity, ContentTerritory } from './contentFormat'

/** What a year's reader is handed. */
export interface YearSheets {
  /** The city sheets whose date covers the year, each with its sources written in. */
  cities: ContentCity[]
  /** The territories of the register — the same for every year. */
  territories: ContentTerritory[]
  /**
   * The « sous l'autorité de » elements of the base (`elements.json`) — every year's, a reader keeps those in force in
   * its year (`content/territorySuzerains`): what « Importer des pays » lays the territories out by (CARTO-736).
   */
  elements: ContentAuthorityElement[]
}

/** Something that can load a year's city sheets. */
export interface YearContentSource {
  /**
   * Load the sheets of a year.
   * @param year - the year
   * @returns its sheets and the territories, checked against their schemas; no sheet for a year that has none
   */
  load(year: number): Promise<YearSheets>
}

/**
 * Fetch one of the export's files as JSON.
 * @param path - its URL
 * @returns the parsed JSON, of no known shape
 * @throws an asset error of the content when the server does not answer with the file
 */
async function fetchJson(path: string): Promise<unknown> {
  const response = await fetchWithin(path)
  if (!response.ok) throw httpError('content', path, response.status)
  return (await response.json()) as unknown
}

/**
 * Create a {@link YearContentSource} that fetches the export's files.
 *
 * **A year the register does not list is not fetched**: it has no sheet of its own — a map drawn before any of its
 * cities is entered —, which is a fact, not a failure. A year it lists whose file is missing is a failure, and thrown.
 * @param base - the folder's URL, ending with a slash: `/content/`
 * @returns a fetch-backed source
 */
export function createFetchYearContentSource(base: string): YearContentSource {
  return {
    async load(year: number): Promise<YearSheets> {
      const sourcesPath = `${base}sources.json`
      const spansPath = `${base}spans.json`
      const elementsPath = `${base}elements.json`
      const [registerJson, sourcesJson, spansJson, elementsJson] = await Promise.all([
        fetchJson(`${base}register.json`),
        fetchJson(sourcesPath),
        fetchJson(spansPath),
        fetchJson(elementsPath),
      ])
      const register = parseContentRegister(registerJson, `${base}register.json`)
      const sources = parseContentSources(sourcesJson, sourcesPath)
      const spans = joinSpans(spansJson, sources, spansPath)
      const yearPath = `${base}years/${String(year)}.json`
      const ofYear = register.years.includes(year)
        ? joinYear(await fetchJson(yearPath), sources, yearPath)
        : []
      const { elements } = parseContentElements(elementsJson, register, sources, elementsPath)
      return {
        cities: sheetsOfYear(ofYear, spans, year),
        territories: register.territories,
        elements,
      }
    },
  }
}
