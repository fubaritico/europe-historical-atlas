/**
 * The index of a year's sources (CORE-677, ATLAS-617): from a year's city sheets, everything its pages of sources
 * show of its cities — the counters, proofs and deductions apart; the tree **sovereign → direct vassal → cities**;
 * the cities the sources give to two holders. Pure and bounded: a list too long for a page is cut here
 * (`alphabetPages`), so no page can be handed more than it may show.
 *
 * **A city is filed by the hierarchical chain of its time** (the dev, 2026-12-09: _"it is the hierarchical chain that
 * helps to situate"_), never by a country of today:
 *
 * - under the last title of its chain — a **sovereign** when the chain ends at one, else a title **no link places
 *   under another**, listed apart and never presented as a sovereign;
 * - then down its chain, vassal after vassal, **as far as the volume asks**: a territory whose cities fit one page lists
 *   them all, those of its vassals with them, each line saying its chain; one that holds more is split into the cities
 *   it holds itself and its direct vassals, each filed the same way — the Empire of 1400 opens on the kingdom of
 *   Germany, which opens on its duchies;
 * - a city whose chain has several readings is filed under the first, the one the map follows, and marked;
 * - a city whose sheet names no title is in a list of its own.
 *
 * A territory is the node, not a title: two kings of France of one year are one « royaume de France ».
 */

import { PAGE_LIMIT, alphabetPages, compareNames } from './alphabetPages'

import type { AlphabetPage } from './alphabetPages'
import type { CityImportance } from '../data/cityImportance'
import type {
  ContentChainTitle,
  ContentCity,
  ContentHolder,
  ContentTerritory,
  ContentTestimony,
  LocalizedText,
} from '../data/contentFormat'

/** One reading of who held a city: the holder, and the sources that say it. */
export interface HolderReading {
  /** The holder's name, as the contribution writes it. */
  readonly holder: string
  /** The ids of the sources that give the city to it, each once. */
  readonly sources: readonly string[]
}

/** A city, as a line of a page of sources. */
export interface IndexCity {
  /** Its sheet's id. */
  readonly id: string
  /** Its name. */
  readonly name: LocalizedText
  /** Its anchor in its page: its French name's slug, followed by its sheet's id — never two alike. */
  readonly anchor: string
  /** Its importance on the map. */
  readonly importance: CityImportance
  /** The territories of its chain, from its holder's up — empty for a city whose sheet names no title. */
  readonly chain: readonly string[]
  /** How many sources speak of it. */
  readonly sources: number
  /** How many of its testimonies were read in a source. */
  readonly proofs: number
  /** How many of its testimonies are a holder taken from its district, never read. */
  readonly deductions: number
  /** Whether its holder was only ever deduced: no source read gives it one. */
  readonly deduced: boolean
  /** Whether its chain has several readings — two lords for one title. */
  readonly divergent: boolean
  /** The holders the sources give it, when they give it two or more — else empty. */
  readonly readings: readonly HolderReading[]
}

/** The cities filed in one place, cut into pages. */
export type CityPages = readonly AlphabetPage<IndexCity>[]

/** A territory of the tree — a head, or a vassal under it — with the cities filed under it. */
export interface IndexNode {
  /** Its territory's number in the CMS. */
  readonly territory: number
  /** Its territory's name. */
  readonly name: string
  /** How many cities are filed under it, its vassals' with its own. */
  readonly cities: number
  /**
   * The cities its own pages list: all of them when it is not split; when it is, those it holds itself — the others
   * are on its vassals' pages.
   */
  readonly pages: CityPages
  /** Its direct vassals, the one with most cities first — empty when its cities fit one page. */
  readonly vassals: readonly IndexNode[]
}

/** The counters of a year. */
export interface IndexCounters {
  /** Its city sheets. */
  readonly cities: number
  /** The testimonies read in a source. */
  readonly proofs: number
  /** The holders taken from a district, never read — counted apart, never as proofs. */
  readonly deductions: number
  /** The sources its testimonies name, each once. */
  readonly sources: number
}

/** Everything the pages of sources show of a year's cities. */
export interface CitiesIndex {
  /** The year. */
  readonly year: number
  /** Its counters. */
  readonly counters: IndexCounters
  /** The capitals, then the large cities, by name. */
  readonly major: readonly IndexCity[]
  /** The sovereigns, the one with most cities first. */
  readonly sovereigns: readonly IndexNode[]
  /** The titles no link places under another, with their cities: we do not know whom they answer to. */
  readonly unplaced: readonly IndexNode[]
  /** The cities whose sheet names no title, in pages. */
  readonly noHolder: CityPages
  /** The cities the sources give to two holders or more, by name. */
  readonly contradictions: readonly IndexCity[]
}

/** How a holder a testimony names is tied to a territory of the register. */
interface TerritoryLookup {
  /** Each territory's name, by its number. */
  readonly names: ReadonlyMap<number, string>
  /** Each territory's number, by its Wikidata id. */
  readonly byWikidata: ReadonlyMap<string, number>
  /** Each territory's number, by its name. */
  readonly byName: ReadonlyMap<string, number>
}

/**
 * What identifies a holder a testimony names: its territory of the register — by the number it carries, else by its
 * Wikidata id, else by its name — so one holder written three ways is one reading; a holder the register does not
 * know is itself, by its Wikidata id or its name.
 * @param holder - the holder
 * @param lookup - the territories of the register
 * @returns its key
 */
function holderKey(holder: ContentHolder, lookup: TerritoryLookup): string {
  const territory =
    holder.territory ??
    (holder.wikidata === null ? undefined : lookup.byWikidata.get(holder.wikidata)) ??
    lookup.byName.get(holder.name)
  if (territory !== undefined) return `territory:${String(territory)}`
  return holder.wikidata ?? `name:${holder.name}`
}

/**
 * The holders the sources give a city, each with its sources. **A holder taken from the city's district is no
 * reading**: a deduction set against a proof would be a contradiction no source makes.
 * @param testimonies - the city's testimonies
 * @param lookup - the territories of the register
 * @returns one reading a holder read, in the order first met
 */
function holderReadings(
  testimonies: readonly ContentTestimony[],
  lookup: TerritoryLookup
): HolderReading[] {
  const readings = new Map<string, { holder: string; sources: Set<string> }>()
  for (const testimony of testimonies) {
    if (testimony.subject !== 'holder' || testimony.byDistrict === true) continue
    const key = holderKey(testimony.holder, lookup)
    const reading = readings.get(key) ?? { holder: testimony.holder.name, sources: new Set() }
    reading.sources.add(testimony.source.id)
    readings.set(key, reading)
  }
  return [...readings.values()].map(({ holder, sources }) => ({ holder, sources: [...sources] }))
}

/**
 * Whether a testimony is a deduction: a holder taken from the city's district.
 * @param testimony - the testimony
 * @returns `true` for a deduction, `false` for a proof
 */
function isDeduction(testimony: ContentTestimony): boolean {
  return testimony.subject === 'holder' && testimony.byDistrict === true
}

/**
 * A territory's name, by the number a chain's title carries.
 * @param title - the chain's title
 * @param lookup - the territories of the register
 * @param city - the sheet, for the error
 * @returns the number and the name
 * @throws {Error} when the title carries no territory, or one the register lacks — the tree has no place for it
 */
function territoryOf(
  title: ContentChainTitle,
  lookup: TerritoryLookup,
  city: ContentCity
): { territory: number; name: string } {
  const name = title.territory === undefined ? undefined : lookup.names.get(title.territory)
  if (title.territory === undefined || name === undefined)
    throw new Error(
      `[core] city sheet ${city.id}: its chain's title « ${title.name} » holds territory ${String(title.territory)}, which the register lacks`
    )
  return { territory: title.territory, name }
}

/**
 * A city as a line.
 * @param city - the sheet
 * @param chain - the territories of its chain, from its holder's up
 * @param lookup - the territories of the register
 * @param slug - how a name is made a part of an address
 * @returns the line
 */
function toLine(
  city: ContentCity,
  chain: readonly string[],
  lookup: TerritoryLookup,
  slug: (name: string) => string
): IndexCity {
  const deductions = city.testimonies.filter(isDeduction).length
  const readings = holderReadings(city.testimonies, lookup)
  const read = city.testimonies.some((each) => each.subject === 'holder' && !isDeduction(each))
  return {
    id: city.id,
    name: city.place.name,
    anchor: `${slug(city.place.name.fr)}-${city.id}`,
    importance: city.importance,
    chain,
    sources: new Set(city.testimonies.map(({ source }) => source.id)).size,
    proofs: city.testimonies.length - deductions,
    deductions,
    deduced: deductions > 0 && !read,
    divergent: (city.chain?.length ?? 0) > 1,
    readings: readings.length > 1 ? readings : [],
  }
}

/** A territory being filled: its cities and its vassals, before they are counted and paged. */
interface Filling {
  /** Its territory's number. */
  territory: number
  /** Its territory's name. */
  name: string
  /** The cities it holds itself. */
  own: IndexCity[]
  /** Its direct vassals, by territory. */
  vassals: Map<number, Filling>
}

/** What a node is ordered by. */
interface Weighed {
  /** How many cities are filed under it. */
  readonly cities: number
  /** Its name. */
  readonly name: string
}

/**
 * Two cities by their French name.
 * @param a - one line
 * @param b - another
 * @returns negative, zero or positive, as `Array.prototype.sort` asks
 */
function byName(a: IndexCity, b: IndexCity): number {
  return compareNames(a.name.fr, b.name.fr)
}

/**
 * Most cities first, then by name.
 * @param a - one node
 * @param b - another
 * @returns negative, zero or positive, as `Array.prototype.sort` asks
 */
function byWeight(a: Weighed, b: Weighed): number {
  return b.cities - a.cities || compareNames(a.name, b.name)
}

/**
 * The name a city is sorted and paged by.
 * @param city - the line
 * @returns its French name
 */
function frenchName(city: IndexCity): string {
  return city.name.fr
}

/**
 * Every city filed under a territory, its vassals' with its own.
 * @param filling - the territory
 * @returns the lines
 */
function allCities(filling: Filling): IndexCity[] {
  return [...filling.own, ...[...filling.vassals.values()].flatMap(allCities)]
}

/**
 * A territory counted, paged and ordered: one list when its cities fit a page, else split into what it holds itself
 * and its direct vassals.
 * @param filling - the territory, filled
 * @param limit - the most cities a page holds
 * @returns its node
 */
function toNode(filling: Filling, limit: number): IndexNode {
  const { territory, name } = filling
  const all = allCities(filling)
  if (all.length <= limit || filling.vassals.size === 0)
    return {
      territory,
      name,
      cities: all.length,
      pages: alphabetPages(all, frenchName, limit),
      vassals: [],
    }
  return {
    territory,
    name,
    cities: all.length,
    pages: alphabetPages(filling.own, frenchName, limit),
    vassals: toNodes(filling.vassals, limit),
  }
}

/**
 * Territories counted, paged and ordered.
 * @param filling - the territories, by number
 * @param limit - the most cities a page holds
 * @returns their nodes, the one with most cities first
 */
function toNodes(filling: ReadonlyMap<number, Filling>, limit: number): IndexNode[] {
  return [...filling.values()].map((each) => toNode(each, limit)).sort(byWeight)
}

/**
 * File a line down its chain's first reading: under its head, then vassal after vassal to its holder.
 * @param heads - the heads being filled, by territory
 * @param line - the city's line
 * @param places - the territories of its chain, from its holder's up — one at least
 */
function file(
  heads: Map<number, Filling>,
  line: IndexCity,
  places: readonly { territory: number; name: string }[]
): void {
  let under = heads
  let node: Filling | undefined
  for (const place of [...places].reverse()) {
    node = under.get(place.territory) ?? { ...place, own: [], vassals: new Map() }
    under.set(place.territory, node)
    under = node.vassals
  }
  if (node === undefined) throw new Error(`[core] city sheet ${line.id}: a chain with no title`)
  node.own.push(line)
}

/** What the index of a year's cities is computed from. */
export interface CitiesIndexInput {
  /** The year. */
  readonly year: number
  /** The year's city sheets, their sources written in (`yearContent.sheetsOfYear`). */
  readonly cities: readonly ContentCity[]
  /** The territories of the register — a chain's title names its own by number. */
  readonly territories: readonly ContentTerritory[]
  /** How a name is made a part of an address (`addressOf.slugOf`). */
  readonly slug: (name: string) => string
  /** The most cities a page holds — `alphabetPages.PAGE_LIMIT` when absent. */
  readonly limit?: number
}

/**
 * The importance a city is listed by among the major ones: capitals first.
 * @param city - the line
 * @returns its rank
 */
function majorRank(city: IndexCity): number {
  return city.importance === 'capital' ? 0 : 1
}

/**
 * The index of a year's cities.
 * @param input - the year, its sheets, the territories, and how an address is made
 * @returns the counters, the tree, the cities without a holder and the contradictions
 * @throws {Error} when a chain's title holds a territory the register lacks
 */
export function citiesIndex(input: CitiesIndexInput): CitiesIndex {
  const { year, cities, territories, slug, limit = PAGE_LIMIT } = input
  const lookup: TerritoryLookup = {
    names: new Map(territories.map(({ id, name }) => [id, name])),
    byWikidata: new Map(
      territories.flatMap(({ id, wikidata }): [string, number][] =>
        wikidata === null ? [] : [[wikidata, id]]
      )
    ),
    byName: new Map(territories.map(({ id, name }) => [name, id])),
  }
  const sovereigns = new Map<number, Filling>()
  const unplaced = new Map<number, Filling>()
  const noHolder: IndexCity[] = []
  const lines: IndexCity[] = []
  for (const city of cities) {
    const reading = city.chain?.[0]
    const places = (reading?.titles ?? []).map((title) => territoryOf(title, lookup, city))
    const line = toLine(
      city,
      places.map(({ name }) => name),
      lookup,
      slug
    )
    lines.push(line)
    if (reading === undefined) noHolder.push(line)
    else file(reading.end === 'sovereign' ? sovereigns : unplaced, line, places)
  }
  return {
    year,
    counters: {
      cities: lines.length,
      proofs: lines.reduce((sum, { proofs }) => sum + proofs, 0),
      deductions: lines.reduce((sum, { deductions }) => sum + deductions, 0),
      sources: new Set(cities.flatMap((city) => city.testimonies.map(({ source }) => source.id)))
        .size,
    },
    major: lines
      .filter(({ importance }) => importance !== 'city')
      .sort((a, b) => majorRank(a) - majorRank(b) || byName(a, b)),
    sovereigns: toNodes(sovereigns, limit),
    unplaced: toNodes(unplaced, limit),
    noHolder: alphabetPages(noHolder, frenchName, limit),
    contradictions: lines.filter(({ readings }) => readings.length > 1).sort(byName),
  }
}
