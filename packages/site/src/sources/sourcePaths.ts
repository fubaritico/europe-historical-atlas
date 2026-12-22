/**
 * The addresses of the pages of sources (ATLAS-678, `files/plans/atlas/scenarii/s18-the-sources-pages.md`) — pure, so
 * the build that lists the pages to render, the loaders that answer them and the links between them agree by
 * construction:
 *
 * - `/sources/1100` — a year; `/sources/1100/ouvrages`, its bibliography; `/sources/1100/contradictions`, the cities
 *   its sources give to two holders; `/sources/1100/vassaux`, who answers to whom;
 * - `/sources/oeuvre/sisic-1925` — a work, whatever the years it serves;
 * - `/sources/1100/villes/royaume-de-france/comte-de-toulouse` — a territory of the year's tree, by the addresses of
 *   its chain from its head down; `…/page-2` for a page after its first;
 * - `/sources/1100/villes/suzerain-inconnu/comte-de-foix` — the same under a head no link places under another;
 * - `/sources/1100/villes/sans-detenteur` — the cities whose sheet names no title.
 */

import type {
  CitiesIndex,
  CityPages,
  IndexNode,
} from '@europe-historical-atlas/core/content/sourcesIndex'

/** The Sources page's own path, the root of every page of sources. */
export const SOURCES_PATH = '/sources'

/** Where the heads no link places under another are filed. */
export const UNPLACED_SEGMENT = 'suzerain-inconnu'

/** Where the cities whose sheet names no title are filed. */
export const NO_HOLDER_SEGMENT = 'sans-detenteur'

/** A page after the first of a list, as its address says it: `page-2`. */
const PAGE_SEGMENT = /^page-([1-9]\d*)$/

/**
 * A year's page.
 * @param year - the year
 * @returns its path
 */
export function yearPath(year: number): string {
  return `${SOURCES_PATH}/${String(year)}`
}

/**
 * A year's map: the atlas's own page, opened on that year (ATLAS-618) — another document than the site's, reached by a
 * plain link.
 * @param year - the year
 * @returns its address
 */
export function mapPath(year: number): string {
  return `/atlas/${String(year)}`
}

/**
 * A work's page.
 * @param address - the last part of its address (`core/content/worksIndex`)
 * @returns its path
 */
export function workPath(address: string): string {
  return `${SOURCES_PATH}/oeuvre/${address}`
}

/**
 * A year's bibliography.
 * @param year - the year
 * @returns its path
 */
export function worksPath(year: number): string {
  return `${yearPath(year)}/ouvrages`
}

/**
 * The cities a year's sources give to two holders.
 * @param year - the year
 * @param page - which page of their list, from 1
 * @returns its path
 */
export function contradictionsPath(year: number, page = 1): string {
  return `${yearPath(year)}/contradictions${page > 1 ? `/page-${String(page)}` : ''}`
}

/**
 * Who answers to whom in a year.
 * @param year - the year
 * @param page - which page of the year's links, from 1
 * @returns its path
 */
export function vassalsPath(year: number, page = 1): string {
  return `${yearPath(year)}/vassaux${page > 1 ? `/page-${String(page)}` : ''}`
}

/**
 * The page a segment of an address names.
 * @param segment - the segment after a list's own address, absent for its first page
 * @returns the page, from 1 — `null` for a segment that names none
 */
export function pageOfSegment(segment: string | undefined): number | null {
  if (segment === undefined) return 1
  const match = PAGE_SEGMENT.exec(segment)
  return match === null ? null : Number(match[1])
}

/**
 * A page of cities of a year.
 * @param year - the year
 * @param segments - where it is filed, under the year's cities
 * @param page - which page of its list, from 1
 * @returns its path
 */
export function citiesPath(year: number, segments: readonly string[], page = 1): string {
  const parts = page > 1 ? [...segments, `page-${String(page)}`] : segments
  return `${yearPath(year)}/villes/${parts.join('/')}`
}

/** A list of cities found at an address, with what its page shows around it. */
export interface CitiesPlace {
  /** Where it is filed, under the year's cities — its address without its page. */
  readonly segments: readonly string[]
  /** The territories from the head down to it — empty for the cities without a holder. */
  readonly trail: readonly IndexNode[]
  /** Whether its head is a territory no element places under another. */
  readonly unplaced: boolean
  /** Its list, in pages. */
  readonly pages: CityPages
  /** Which page the address names, from 1. */
  readonly page: number
}

/**
 * Split an address into where a list is filed and which of its pages is asked.
 * @param segments - the address under the year's cities
 * @returns the place's segments and the page, from 1
 */
function splitPage(segments: readonly string[]): { place: readonly string[]; page: number } {
  const last = segments[segments.length - 1]
  const match = last === undefined ? null : PAGE_SEGMENT.exec(last)
  if (match === null) return { place: segments, page: 1 }
  return { place: segments.slice(0, -1), page: Number(match[1]) }
}

/**
 * Walk a year's tree down an address.
 * @param heads - the heads the address starts among
 * @param addresses - the address, a territory a segment
 * @param addressOf - each territory's address
 * @returns the territories walked, or `null` when a segment names none
 */
function walk(
  heads: readonly IndexNode[],
  addresses: readonly string[],
  addressOf: (territory: number) => string
): IndexNode[] | null {
  const trail: IndexNode[] = []
  let among = heads
  for (const address of addresses) {
    const node = among.find(({ territory }) => addressOf(territory) === address)
    if (node === undefined) return null
    trail.push(node)
    among = node.vassals
  }
  return trail
}

/**
 * A list at its page, when it has that page.
 * @param pages - the list, in pages
 * @param segments - where it is filed
 * @param page - the page asked, from 1
 * @param trail - the territories down to it
 * @param unplaced - whether its head is a territory no element places
 * @returns the place, or `null` when the list has no such page — a territory with no city of its own still has its
 *   first, where its vassals are listed
 */
function paged(
  pages: CityPages,
  segments: readonly string[],
  page: number,
  trail: readonly IndexNode[] = [],
  unplaced = false
): CitiesPlace | null {
  return page > Math.max(1, pages.length) ? null : { segments, trail, unplaced, pages, page }
}

/**
 * The list of cities an address names.
 * @param index - the year's index
 * @param segments - the address under the year's cities, as the router splits it
 * @param addressOf - each territory's address
 * @returns the list and its page, or `null` when the address names none — a page that does not exist
 */
export function citiesPlaceAt(
  index: CitiesIndex,
  segments: readonly string[],
  addressOf: (territory: number) => string
): CitiesPlace | null {
  const { place, page } = splitPage(segments)
  const [first, ...rest] = place
  if (first === undefined) return null
  // No page for an empty list of cities without a holder: the build lists none (`yearPaths`), and no page links to one
  if (first === NO_HOLDER_SEGMENT)
    return rest.length > 0 || index.noHolder.length === 0
      ? null
      : paged(index.noHolder, place, page)
  const unplaced = first === UNPLACED_SEGMENT
  const trail = walk(
    unplaced ? index.unplaced : index.sovereigns,
    unplaced ? rest : place,
    addressOf
  )
  const node = trail?.[trail.length - 1]
  if (trail === null || node === undefined) return null
  return paged(node.pages, place, page, trail, unplaced)
}

/**
 * Every path of a node and of the nodes under it.
 * @param year - the year
 * @param node - the node
 * @param above - the segments of the nodes above it
 * @param addressOf - each territory's address
 * @returns the paths
 */
function nodePaths(
  year: number,
  node: IndexNode,
  above: readonly string[],
  addressOf: (territory: number) => string
): string[] {
  const segments = [...above, addressOf(node.territory)]
  const count = Math.max(1, node.pages.length)
  return [
    ...Array.from({ length: count }, (_, at) => citiesPath(year, segments, at + 1)),
    ...node.vassals.flatMap((vassal) => nodePaths(year, vassal, segments, addressOf)),
  ]
}

/**
 * Where each city of a node and of the nodes under it is listed: its page, at its anchor.
 * @param year - the year
 * @param node - the node
 * @param above - the segments of the nodes above it
 * @param addressOf - each territory's address
 * @returns one entry a city: its sheet's id, its address
 */
function nodeCities(
  year: number,
  node: IndexNode,
  above: readonly string[],
  addressOf: (territory: number) => string
): [string, string][] {
  const segments = [...above, addressOf(node.territory)]
  return [
    ...pagedCities(year, segments, node.pages),
    ...node.vassals.flatMap((vassal) => nodeCities(year, vassal, segments, addressOf)),
  ]
}

/**
 * Where each city of a list is: its page, at its anchor.
 * @param year - the year
 * @param segments - where the list is filed
 * @param pages - the list, in pages
 * @returns one entry a city: its sheet's id, its address
 */
function pagedCities(
  year: number,
  segments: readonly string[],
  pages: CityPages
): [string, string][] {
  return pages.flatMap(({ items }, at) =>
    items.map(({ id, anchor }): [string, string] => [
      id,
      `${citiesPath(year, segments, at + 1)}#${anchor}`,
    ])
  )
}

/**
 * Where each city of a year is listed — what a contradiction, a work's page and the search link a city by.
 * @param index - the year's index
 * @param addressOf - each territory's address
 * @returns each city's address, by its sheet's id: its page, at its anchor
 */
export function cityAddresses(
  index: CitiesIndex,
  addressOf: (territory: number) => string
): Map<string, string> {
  const { year } = index
  return new Map([
    ...index.sovereigns.flatMap((node) => nodeCities(year, node, [], addressOf)),
    ...index.unplaced.flatMap((node) => nodeCities(year, node, [UNPLACED_SEGMENT], addressOf)),
    ...pagedCities(year, [NO_HOLDER_SEGMENT], index.noHolder),
  ])
}

// A list has its first page even when it is empty: the page says so
const numbered = (count: number | undefined): number[] =>
  Array.from({ length: Math.max(1, count ?? 1) }, (_, at) => at + 1)

/**
 * Every page of sources of a year: the year's, its bibliography, its contradictions, its vassals, then each list of
 * its cities, page by page.
 * @param index - the year's index
 * @param addressOf - each territory's address
 * @param pages - how many pages the year's links and its contradictions are cut into — one each when absent
 * @param pages.links - the pages of the year's links
 * @param pages.contradictions - the pages of the year's contradictions
 * @returns the paths, each once
 * @throws {Error} when two pages get one path — one would be written over the other
 */
export function yearPaths(
  index: CitiesIndex,
  addressOf: (territory: number) => string,
  pages: { links?: number; contradictions?: number } = {}
): string[] {
  const { year } = index
  const paths = [
    yearPath(year),
    worksPath(year),
    ...numbered(pages.contradictions).map((page) => contradictionsPath(year, page)),
    ...numbered(pages.links).map((page) => vassalsPath(year, page)),
    ...index.sovereigns.flatMap((node) => nodePaths(year, node, [], addressOf)),
    ...index.unplaced.flatMap((node) => nodePaths(year, node, [UNPLACED_SEGMENT], addressOf)),
    ...index.noHolder.map((_, at) => citiesPath(year, [NO_HOLDER_SEGMENT], at + 1)),
  ]
  const seen = new Set<string>()
  for (const path of paths) {
    if (seen.has(path)) throw new Error(`[site] two pages of sources get the path ${path}`)
    seen.add(path)
  }
  return paths
}
