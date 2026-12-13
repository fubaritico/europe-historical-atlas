/**
 * What each page of sources is handed (ATLAS-678): the part of the year's index its page shows, with the addresses of
 * the pages it links to — computed here, at the build, so a page receives nothing it does not show and builds no
 * address itself.
 */

import { compareNames } from '@europe-historical-atlas/core/content/alphabetPages'
import { onlineAddress } from '@europe-historical-atlas/core/data/contentFormat'

import {
  NO_HOLDER_SEGMENT,
  UNPLACED_SEGMENT,
  citiesPath,
  citiesPlaceAt,
  cityAddresses,
  contradictionsPath,
  vassalsPath,
  workPath,
  yearPath,
} from './sourcePaths'

import type { SourcesData, YearSources } from './sourcesData.server'
import type { DateState } from '@europe-historical-atlas/core/content/dateStates'
import type {
  IndexCity,
  IndexCounters,
  IndexNode,
} from '@europe-historical-atlas/core/content/sourcesIndex'
import type { YearLink } from '@europe-historical-atlas/core/content/vassalsIndex'
import type { WorkSection, YearWork } from '@europe-historical-atlas/core/content/worksIndex'

/** A date of the stack, as its line shows it. */
export interface DateLine {
  /** The year. */
  readonly year: number
  /** Where it stands. */
  readonly state: DateState
  /** How many city sheets the base holds for it. */
  readonly cities: number
  /** Its page and its counters, for a date whose map is online — `null` for the others, which have no page. */
  readonly published: { readonly path: string; readonly counters: IndexCounters } | null
}

/** A link to a list of cities, with its number of cities. */
export interface PlaceLink {
  /** The territory's name. */
  readonly name: string
  /** Its page. */
  readonly path: string
  /** How many cities are filed under it. */
  readonly cities: number
}

/** A work of the year, as the year's page lists it. */
export interface WorkLine {
  /** Its key. */
  readonly key: string
  /** Its own page. */
  readonly path: string
  /** Its title. */
  readonly title: string
  /** Its author, or `null`. */
  readonly author: string | null
  /** How many cities it proves that year. */
  readonly cities: number
}

/** What a year's page shows. */
export interface YearPageData {
  /** The year. */
  readonly year: number
  /** Its counters. */
  readonly counters: IndexCounters
  /** The year before whose map is online, or `null`. */
  readonly before: number | null
  /** The year after whose map is online, or `null`. */
  readonly after: number | null
  /** The sovereigns, the one with most cities first. */
  readonly sovereigns: readonly PlaceLink[]
  /** The titles no link places under another. */
  readonly unplaced: readonly PlaceLink[]
  /** The cities without a holder: their page and their number, the page naming them — `null` when there is none. */
  readonly noHolder: Omit<PlaceLink, 'name'> | null
  /** The first works of the year: the documents and the scholars' works that prove the most cities. */
  readonly works: readonly WorkLine[]
  /** How many cities have two holders read. */
  readonly contradictions: number
  /** How many links hold in the year: a title answering to another. */
  readonly links: number
}

/** One testimony under a city. */
export interface ProofLine {
  /** Its source's author, or `null`. */
  readonly author: string | null
  /** Its source's title. */
  readonly title: string
  /** Where in the source, or `null`. */
  readonly where: string | null
  /** The source's own words, or `null`. */
  readonly quotation: string | null
  /** Whether it is a holder taken from the city's district, never read. */
  readonly deduction: boolean
}

/** A city's line, with what it unfolds on. */
export interface CityLine extends IndexCity {
  /** Its testimonies, in the sheet's order. */
  readonly testimonies: readonly ProofLine[]
}

/** A page of a list, as the list's navigation names it. */
export interface PageLink {
  /** Its first city's name. */
  readonly from: string
  /** Its last city's name. */
  readonly to: string
  /** Its address. */
  readonly path: string
  /** Whether it is the page shown. */
  readonly current: boolean
}

/** What a page of cities shows. */
export interface CitiesPageData {
  /** The year. */
  readonly year: number
  /** The territory's name — `null` for the cities without a holder. */
  readonly name: string | null
  /** Whether its head is a title no link places under another. */
  readonly unplaced: boolean
  /** The territories above it, the head first, each with its page. */
  readonly trail: readonly PlaceLink[]
  /** Its direct vassals, each with its page — empty when its cities fit its own pages. */
  readonly vassals: readonly PlaceLink[]
  /** The pages of its list — empty when it has one page or none. */
  readonly pages: readonly PageLink[]
  /** The cities of the page shown. */
  readonly cities: readonly CityLine[]
}

/** How many works a year's page lists first. */
const FIRST_WORKS = 10

/**
 * The stack of dates, each published date with its page and its counters.
 * @param data - the site's sources
 * @returns the dates, ascending
 */
export function datesPageData(data: SourcesData): DateLine[] {
  return data.stack.map(({ year, state, cities }) => ({
    year,
    state,
    cities,
    published:
      state === 'published'
        ? { path: yearPath(year), counters: data.year(year).index.counters }
        : null,
  }))
}

/**
 * Links to the nodes of one level of a year's tree.
 * @param data - the site's sources
 * @param year - the year
 * @param nodes - the nodes
 * @param above - the segments of the nodes above them
 * @returns one link a node
 */
function placeLinks(
  data: SourcesData,
  year: number,
  nodes: readonly IndexNode[],
  above: readonly string[]
): PlaceLink[] {
  return nodes.map(({ territory, name, cities }) => ({
    name,
    path: citiesPath(year, [...above, data.addressOf(territory)]),
    cities,
  }))
}

/**
 * What a year's page shows.
 * @param data - the site's sources
 * @param year - the year
 * @returns its data, or `null` for a year whose map is not online — it has no page
 */
export function yearPageData(data: SourcesData, year: number): YearPageData | null {
  const at = data.published.indexOf(year)
  if (at === -1) return null
  const { index, works, vassals } = data.year(year)
  const missing = index.noHolder.reduce((sum, { items }) => sum + items.length, 0)
  return {
    year,
    counters: index.counters,
    before: data.published[at - 1] ?? null,
    after: data.published[at + 1] ?? null,
    sovereigns: placeLinks(data, year, index.sovereigns, []),
    unplaced: placeLinks(data, year, index.unplaced, [UNPLACED_SEGMENT]),
    noHolder:
      missing === 0 ? null : { path: citiesPath(year, [NO_HOLDER_SEGMENT]), cities: missing },
    works: [...works.primary, ...works.scholarly]
      // The sections' own order, over the two together: the cities proved, then the proofs, then the title
      .sort(
        (a, b) =>
          b.cities - a.cities || b.proofs - a.proofs || compareNames(a.work.title, b.work.title)
      )
      .slice(0, FIRST_WORKS)
      .map(({ work, cities }) => ({
        key: work.key,
        path: workPath(work.address),
        title: work.title,
        author: work.author,
        cities,
      })),
    contradictions: index.contradictions.length,
    links: vassals
      .flatMap(({ groups }) => groups)
      .reduce((sum, { links }) => sum + links.length, 0),
  }
}

/**
 * A city's line with its testimonies.
 * @param line - the line of the index
 * @param sources - the year's sources
 * @returns the line, unfolding on its proofs
 * @throws {Error} when the index names a sheet the year lacks — the two are of two readings
 */
function cityLine(line: IndexCity, sources: YearSources): CityLine {
  const sheet = sources.sheets.get(line.id)
  if (sheet === undefined)
    throw new Error(`[site] the index names the city sheet ${line.id}, which the year lacks`)
  return {
    ...line,
    testimonies: sheet.testimonies.map((testimony) => ({
      author: testimony.source.author,
      title: testimony.source.title,
      where: testimony.where,
      quotation: testimony.quotation,
      deduction: testimony.subject === 'holder' && testimony.byDistrict === true,
    })),
  }
}

/**
 * What a page of cities shows.
 * @param data - the site's sources
 * @param year - the year
 * @param segments - the address under the year's cities, as the router splits it
 * @returns its data, or `null` when the year has no page or the address names no list
 */
export function citiesPageData(
  data: SourcesData,
  year: number,
  segments: readonly string[]
): CitiesPageData | null {
  if (!data.published.includes(year)) return null
  const sources = data.year(year)
  const place = citiesPlaceAt(sources.index, segments, data.addressOf)
  if (place === null) return null
  const prefix = place.unplaced ? [UNPLACED_SEGMENT] : []
  const addresses = place.trail.map(({ territory }) => data.addressOf(territory))
  const trail = place.trail.map(({ name, cities }, at): PlaceLink => ({
    name,
    path: citiesPath(year, [...prefix, ...addresses.slice(0, at + 1)]),
    cities,
  }))
  const node = place.trail[place.trail.length - 1]
  return {
    year,
    name: node?.name ?? null,
    unplaced: place.unplaced,
    trail: trail.slice(0, -1),
    vassals: node === undefined ? [] : placeLinks(data, year, node.vassals, place.segments),
    pages:
      place.pages.length > 1
        ? place.pages.map(({ from, to }, at) => ({
            from,
            to,
            path: citiesPath(year, place.segments, at + 1),
            current: at + 1 === place.page,
          }))
        : [],
    cities: (place.pages[place.page - 1]?.items ?? []).map((line) => cityLine(line, sources)),
  }
}

/** A work of a year's bibliography, as its line shows it. */
export interface BibliographyLine {
  /** Its key. */
  readonly key: string
  /** Its own page. */
  readonly path: string
  /** Its title — an encyclopaedia's site. */
  readonly title: string
  /** Its author, or `null`. */
  readonly author: string | null
  /** The year of the edition read, or `null`. */
  readonly editionYear: number | null
  /** Where it is read online — a web address alone, never a path of the disk (`onlineAddress`) — or `null`. */
  readonly url: string | null
  /** How many of its sources the year names — an encyclopaedia's articles. */
  readonly named: number
  /** How many cities it proves that year. */
  readonly cities: number
  /** Whether it is of the head of the bibliography. */
  readonly head: boolean
}

/** What a year's bibliography shows. */
export interface WorksPageData {
  /** The year. */
  readonly year: number
  /** How many works are of the head: those that carry most of the proofs. */
  readonly head: number
  /** Its sections, each ranked by the cities its works prove. */
  readonly sections: Readonly<Record<WorkSection, readonly BibliographyLine[]>>
}

/**
 * A work of the year as its line.
 * @param counted - the work in the year
 * @returns the line
 */
function bibliographyLine(counted: YearWork): BibliographyLine {
  const { key, address, title, author, editionYear, url } = counted.work
  const { named, cities, head } = counted
  return {
    key,
    path: workPath(address),
    title,
    author,
    editionYear,
    url: onlineAddress(url),
    named,
    cities,
    head,
  }
}

/**
 * What a year's bibliography shows.
 * @param data - the site's sources
 * @param year - the year
 * @returns its data, or `null` for a year whose map is not online
 */
export function worksPageData(data: SourcesData, year: number): WorksPageData | null {
  if (!data.published.includes(year)) return null
  const { works } = data.year(year)
  return {
    year,
    head: [...works.primary, ...works.scholarly].filter(({ head }) => head).length,
    sections: {
      primary: works.primary.map(bibliographyLine),
      scholarly: works.scholarly.map(bibliographyLine),
      tertiary: works.tertiary.map(bibliographyLine),
      unfiled: works.unfiled.map(bibliographyLine),
    },
  }
}

/** One reading of who held a city, with the sources that say it, named. */
export interface ReadingLine {
  /** The holder's name. */
  readonly holder: string
  /** The sources that give the city to it: each one's author and title. */
  readonly sources: readonly { readonly author: string | null; readonly title: string }[]
}

/** A city two readings give to two holders. */
export interface ContradictionLine {
  /** Its sheet's id. */
  readonly id: string
  /** Its French name. */
  readonly name: string
  /** Where it is listed among the year's cities: its page, at its anchor. */
  readonly path: string
  /** Its readings, side by side — none said right. */
  readonly readings: readonly ReadingLine[]
}

/** What the page of a year's contradictions shows. */
export interface ContradictionsPageData {
  /** The year. */
  readonly year: number
  /** The pages of the list — empty when it fits one page. */
  readonly pages: readonly PageLink[]
  /** The cities of the page shown, by name. */
  readonly cities: readonly ContradictionLine[]
}

/**
 * A contradicted city as its line.
 * @param line - the city's line of the index
 * @param sources - the year's sources
 * @param addresses - where each city of the year is listed
 * @returns the line, its sources named
 * @throws {Error} when the index names a sheet or a source the year lacks, or a city no page lists
 */
function contradictionLine(
  line: IndexCity,
  sources: YearSources,
  addresses: ReadonlyMap<string, string>
): ContradictionLine {
  const sheet = sources.sheets.get(line.id)
  const path = addresses.get(line.id)
  if (sheet === undefined || path === undefined)
    throw new Error(
      `[site] the index names the city sheet ${line.id}, which no page of the year lists`
    )
  const named = new Map(sheet.testimonies.map(({ source }) => [source.id, source]))
  return {
    id: line.id,
    name: line.name.fr,
    path,
    readings: line.readings.map(({ holder, sources: ids }) => ({
      holder,
      sources: ids.map((id) => {
        const source = named.get(id)
        if (source === undefined)
          throw new Error(
            `[site] city sheet ${line.id}: a reading names the source ${id}, which its sheet lacks`
          )
        return { author: source.author, title: source.title }
      }),
    })),
  }
}

/**
 * What a page of a year's contradictions shows.
 * @param data - the site's sources
 * @param year - the year
 * @param page - which page of the list, from 1
 * @returns its data, or `null` for a year whose map is not online or a page the list does not have
 */
export function contradictionsPageData(
  data: SourcesData,
  year: number,
  page = 1
): ContradictionsPageData | null {
  if (!data.published.includes(year)) return null
  const sources = data.year(year)
  const pages = sources.contradictions
  if (!Number.isInteger(page) || page < 1 || page > Math.max(1, pages.length)) return null
  const addresses = cityAddresses(sources.index, data.addressOf)
  return {
    year,
    pages:
      pages.length > 1
        ? pages.map(({ from, to }, at) => ({
            from,
            to,
            path: contradictionsPath(year, at + 1),
            current: at + 1 === page,
          }))
        : [],
    cities: (pages[page - 1]?.items ?? []).map((line) =>
      contradictionLine(line, sources, addresses)
    ),
  }
}

/** One source line of a link, its source named. */
export interface LinkProof {
  /** Its source's author, or `null`. */
  readonly author: string | null
  /** Its source's title. */
  readonly title: string
  /** Where in the source, or `null`. */
  readonly where: string | null
  /** The source's own words, or `null`. */
  readonly quotation: string | null
  /** The name as the source writes the person or the land, or `null`. */
  readonly asWritten: string | null
}

/** A link of the year, as its line shows it. */
export interface LinkLine {
  /** The link's id. */
  readonly id: string
  /** The territory that answers. */
  readonly vassal: string
  /** The title that answers: who holds the territory, and when. */
  readonly vassalTitle: string
  /** Whether it is a homage or a tribute alone, which the map does not follow. */
  readonly homage: boolean
  /** Whether its vassal answers to another suzerain too that year. */
  readonly contested: boolean
  /** What the sources say of it. */
  readonly proofs: readonly LinkProof[]
}

/** A page of a year's links, as the navigation names it: its first and last suzerains. */
export interface LinksPageLink {
  /** The first territory answered to on the page — `null` for the links that answer to no one. */
  readonly from: string | null
  /** The last territory answered to on the page. */
  readonly to: string | null
  /** Its address. */
  readonly path: string
  /** Whether it is the page shown. */
  readonly current: boolean
}

/** What a page of a year's vassals shows. */
export interface VassalsPageData {
  /** The year. */
  readonly year: number
  /** The pages of the year's links — empty when they fit one page. */
  readonly pages: readonly LinksPageLink[]
  /** The links of the page shown, by the territory answered to — `null` for those that answer to no one. */
  readonly groups: readonly {
    readonly suzerain: string | null
    readonly links: readonly LinkLine[]
  }[]
}

/**
 * A link of the year as its line, its sources named.
 * @param link - the link
 * @param data - the site's sources
 * @returns the line
 */
function linkLine(link: YearLink, data: SourcesData): LinkLine {
  const { id, vassal, vassalTitle, nature, contested, lines } = link
  return {
    id,
    vassal,
    vassalTitle,
    homage: nature === 'homage',
    contested,
    proofs: lines.map(({ source, where, quotation, asWritten }) => {
      const { author, title } = data.sourceOf(source)
      return { author, title, where, quotation, asWritten }
    }),
  }
}

/**
 * What a page of a year's vassals shows.
 * @param data - the site's sources
 * @param year - the year
 * @param page - which page of the year's links, from 1
 * @returns its data, or `null` for a year whose map is not online or a page its links do not have
 */
export function vassalsPageData(data: SourcesData, year: number, page = 1): VassalsPageData | null {
  if (!data.published.includes(year)) return null
  const pages = data.year(year).vassals
  if (!Number.isInteger(page) || page < 1 || page > Math.max(1, pages.length)) return null
  return {
    year,
    pages:
      pages.length > 1
        ? pages.map(({ from, to }, at) => ({
            from,
            to,
            path: vassalsPath(year, at + 1),
            current: at + 1 === page,
          }))
        : [],
    groups: (pages[page - 1]?.groups ?? []).map(({ suzerain, links }) => ({
      suzerain,
      links: links.map((link) => linkLine(link, data)),
    })),
  }
}
