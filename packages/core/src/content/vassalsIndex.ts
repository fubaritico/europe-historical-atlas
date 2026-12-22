/**
 * Who answers to whom in a year (CORE-677, ATLAS-617): the « sous l'autorité de » elements of the base in force in the
 * year (CMS-779, by the rule of an element's end, `data/territoryChain.lastYearInForce`) — the effective ones and the
 * homages alike, as the links were: the page says what the sources say, the chain chooses what it follows — each with
 * the sources that say it, grouped by the territory answered to — what the page of a year's vassals shows, and what a step of a city's chain is proved by.
 *
 * **An element is contested when its territory answers, the same year, to two suzerains by an effective subjection** —
 * two readings of the sources, both kept, neither said right; « no one » (sovereign) is a reading too. A homage alone
 * beside an effective element is no contest: the two say two different things (`data/linkNature`). An element of
 * unknown dependence says nothing of who is above, and is not listed.
 */

import { lastYearInForce } from '../data/territoryChain'
import { yearSpanOf } from '../time/dateOverlap'

import { PAGE_LIMIT, compareNames } from './alphabetPages'

import type {
  ContentAuthorityElement,
  ContentLinkLine,
  ContentTerritory,
} from '../data/contentFormat'
import type { LinkNature } from '../data/linkNature'
import type { ElementYears } from '../data/territoryChain'

/** An element of a year, as its line reads: « X relève de Y ». */
export interface YearLink {
  /** The element's id in the CMS. */
  readonly id: string
  /** The territory that answers. */
  readonly vassal: string
  /** The persons holding it over the element, as the contribution names them — a bonus, often none. */
  readonly persons: readonly string[]
  /** An effective subjection, which the map follows, or a homage alone. */
  readonly nature: LinkNature
  /** Whether its territory answers to another suzerain too that year, by an effective subjection. */
  readonly contested: boolean
  /** What the sources say, one line a source — empty for an element entered without one. */
  readonly lines: readonly ContentLinkLine[]
}

/** The elements answered to one territory in a year. */
export interface SuzerainLinks {
  /** The territory answered to — `null` for the elements that say a territory answers to no one. */
  readonly suzerain: string | null
  /** Its elements, by the vassal's name. */
  readonly links: readonly YearLink[]
}

/**
 * A territory's name.
 * @param territory - its number
 * @param names - each territory's name, by its number
 * @param element - the element naming it, for the error
 * @returns the name
 * @throws {Error} when the register lacks the territory
 */
function territoryName(
  territory: number,
  names: ReadonlyMap<number, string>,
  element: ContentAuthorityElement
): string {
  const name = names.get(territory)
  if (name === undefined)
    throw new Error(
      `[core] the element ${element.id} names territory ${String(territory)}, which the register lacks`
    )
  return name
}

/**
 * The territories that answer to two suzerains or more in the elements handed, by an effective subjection — « no one »
 * counting as one.
 * @param elements - the elements in force in a year, not of unknown dependence
 * @returns their territories' numbers
 */
function contestedTerritories(elements: readonly ContentAuthorityElement[]): Set<number> {
  const above = new Map<number, Set<number | null>>()
  for (const { territory, suzerain, nature } of elements) {
    if (nature !== 'effective') continue
    const answered = above.get(territory) ?? new Set()
    answered.add(suzerain)
    above.set(territory, answered)
  }
  return new Set(
    [...above].filter(([, answered]) => answered.size > 1).map(([territory]) => territory)
  )
}

/**
 * An element by its years, as the rule of its end reads it: an instant is a start alone, an interval a start and an end.
 * @param element - the element
 * @returns its nature, start year and end year
 */
function yearsOf(element: ContentAuthorityElement): ElementYears {
  const { from, to } = yearSpanOf(element.date)
  return { nature: element.nature, start: from, end: element.date.kind === 'instant' ? null : to }
}

/**
 * The elements in force in a year, of either nature: started, and not past their last year — their end entered, never
 * past the next start of their territory and nature.
 * @param elements - every element
 * @param year - the year
 * @returns those in force, in the order given
 */
function inForce(
  elements: readonly ContentAuthorityElement[],
  year: number
): ContentAuthorityElement[] {
  const byTerritory = new Map<number, ElementYears[]>()
  for (const element of elements)
    byTerritory.set(element.territory, [
      ...(byTerritory.get(element.territory) ?? []),
      yearsOf(element),
    ])
  return elements.filter((element) => {
    const years = yearsOf(element)
    if (years.start > year) return false
    const last = lastYearInForce(years, byTerritory.get(element.territory) ?? [])
    return last === null || year <= last
  })
}

/**
 * The elements in force in a year, grouped by the territory answered to.
 * @param elements - every « sous l'autorité de » element of the base (`elements.json`)
 * @param territories - the territories of the register
 * @param year - the year
 * @returns the groups, by the suzerain's name — the elements that answer to no one last
 * @throws {Error} when an element names a territory the register lacks
 */
export function vassalsIndex(
  elements: readonly ContentAuthorityElement[],
  territories: readonly ContentTerritory[],
  year: number
): SuzerainLinks[] {
  const names = new Map(territories.map(({ id, name }) => [id, name]))
  const valid = inForce(elements, year).filter(({ answersTo }) => answersTo !== 'unknown')
  const contested = contestedTerritories(valid)
  const groups = new Map<string | null, YearLink[]>()
  for (const element of valid) {
    const suzerain =
      element.suzerain === null ? null : territoryName(element.suzerain, names, element)
    const group = groups.get(suzerain) ?? []
    group.push({
      id: element.id,
      vassal: territoryName(element.territory, names, element),
      persons: element.persons.map(({ name }) => name),
      nature: element.nature,
      contested: element.nature === 'effective' && contested.has(element.territory),
      lines: element.lines,
    })
    groups.set(suzerain, group)
  }
  return [...groups]
    .map(([suzerain, links]) => ({
      suzerain,
      links: links.sort((a, b) => compareNames(a.vassal, b.vassal) || compareNames(a.id, b.id)),
    }))
    .sort((a, b) => {
      if (a.suzerain === null || b.suzerain === null)
        return Number(a.suzerain === null) - Number(b.suzerain === null)
      return compareNames(a.suzerain, b.suzerain)
    })
}

/** A page of a year's links: some suzerains with their links, in the alphabet's order. */
export interface LinksPage {
  /** The first territory answered to on the page — `null` for the links that answer to no one. */
  readonly from: string | null
  /** The last territory answered to on the page. */
  readonly to: string | null
  /** The page's groups. */
  readonly groups: readonly SuzerainLinks[]
}

/**
 * Cut a year's links into pages, never parting a suzerain's links: a page takes suzerains while it holds no more
 * links than the limit — a suzerain with more links than a page holds has a page to itself, whole.
 * @param groups - the year's links, by the territory answered to ({@link vassalsIndex})
 * @param limit - the most links a page holds, a suzerain's own apart
 * @returns the pages, in the groups' order — none for no link
 * @throws {RangeError} when the limit is not a whole number of at least one
 */
export function linksPages(
  groups: readonly SuzerainLinks[],
  limit: number = PAGE_LIMIT
): LinksPage[] {
  if (!Number.isInteger(limit) || limit < 1)
    throw new RangeError(
      `[core] a page holds a whole number of links, at least one: ${String(limit)}`
    )
  const pages: SuzerainLinks[][] = []
  let held = 0
  for (const group of groups) {
    const last = pages[pages.length - 1]
    if (last === undefined || held + group.links.length > limit) {
      pages.push([group])
      held = group.links.length
    } else {
      last.push(group)
      held += group.links.length
    }
  }
  return pages.map((page) => ({
    from: page[0]?.suzerain ?? null,
    to: page[page.length - 1]?.suzerain ?? null,
    groups: page,
  }))
}
