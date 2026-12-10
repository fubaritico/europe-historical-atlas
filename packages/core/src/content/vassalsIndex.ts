/**
 * Who answers to whom in a year (CORE-677, ATLAS-617): the hierarchical links of the base that hold in the year, each
 * with the sources that say it, grouped by the territory answered to — what the page of a year's vassals shows, and
 * what a step of a city's chain is proved by.
 *
 * **A link is contested when its vassal answers, the same year, to two suzerains by an effective subjection** — two
 * readings of the sources, both kept, neither said right. A homage alone beside an effective link is no contest: the
 * two say two different things (`data/linkNature`).
 */

import { dateCoversYear } from '../time/dateOverlap'

import { PAGE_LIMIT, compareNames } from './alphabetPages'

import type {
  ContentHierarchy,
  ContentLink,
  ContentLinkLine,
  ContentLinkTitle,
  ContentTerritory,
} from '../data/contentFormat'
import type { LinkNature } from '../data/linkNature'

/** A link of a year, as its line reads: « X relève de Y ». */
export interface YearLink {
  /** The link's id in the CMS. */
  readonly id: string
  /** The territory that answers. */
  readonly vassal: string
  /** The title that answers, as the contribution writes it: who holds the territory, and when. */
  readonly vassalTitle: string
  /** An effective subjection, which the map follows, or a homage or tribute alone. */
  readonly nature: LinkNature
  /** Whether its vassal answers to another suzerain too that year, by an effective subjection. */
  readonly contested: boolean
  /** What the sources say, one line a source — empty for a link entered before its source. */
  readonly lines: readonly ContentLinkLine[]
}

/** The links answered to one territory in a year. */
export interface SuzerainLinks {
  /** The territory answered to — `null` for the links a source states answer to no one. */
  readonly suzerain: string | null
  /** Its links, by the vassal's name. */
  readonly links: readonly YearLink[]
}

/**
 * The territory a title holds, by name.
 * @param title - the title
 * @param names - each territory's name, by its number
 * @returns the territory's name
 * @throws {Error} when the title carries no territory, or one the register lacks
 */
function territoryName(title: ContentLinkTitle, names: ReadonlyMap<number, string>): string {
  const name = title.territory === undefined ? undefined : names.get(title.territory)
  if (name === undefined)
    throw new Error(
      `[core] the title ${title.id} « ${title.name} » holds territory ${String(title.territory)}, which the register lacks`
    )
  return name
}

/**
 * The vassals that answer to two suzerains or more in the links handed, by an effective subjection. **« No one » is
 * a reading too**: a title one source states sovereign and another places under a suzerain is contested — the two
 * sources disagree on whether it answers at all.
 * @param links - the links of a year
 * @returns the ids of those vassals' titles
 */
function contestedVassals(links: readonly ContentLink[]): Set<string> {
  const suzerains = new Map<string, Set<string | null>>()
  for (const { vassal, suzerain, nature } of links) {
    if (nature !== 'effective') continue
    const answered = suzerains.get(vassal) ?? new Set()
    answered.add(suzerain)
    suzerains.set(vassal, answered)
  }
  return new Set(
    [...suzerains].filter(([, answered]) => answered.size > 1).map(([vassal]) => vassal)
  )
}

/**
 * The links that hold in a year, grouped by the territory answered to.
 * @param hierarchy - every link of the base and the titles they name (`links.json`)
 * @param territories - the territories of the register
 * @param year - the year
 * @returns the groups, by the suzerain's name — the links that answer to no one last
 * @throws {Error} when a link names a title the hierarchy lacks, or a title holds a territory the register lacks
 */
export function vassalsIndex(
  hierarchy: ContentHierarchy,
  territories: readonly ContentTerritory[],
  year: number
): SuzerainLinks[] {
  const names = new Map(territories.map(({ id, name }) => [id, name]))
  const titles = new Map(hierarchy.titles.map((title) => [title.id, title]))
  const titleOf = (id: string, link: ContentLink): ContentLinkTitle => {
    const title = titles.get(id)
    if (title === undefined)
      throw new Error(`[core] the link ${link.id} names the title ${id}, which the hierarchy lacks`)
    return title
  }
  const valid = hierarchy.links.filter(({ date }) => dateCoversYear(date, year))
  const contested = contestedVassals(valid)
  const groups = new Map<string | null, YearLink[]>()
  for (const link of valid) {
    const vassal = titleOf(link.vassal, link)
    const suzerain =
      link.suzerain === null ? null : territoryName(titleOf(link.suzerain, link), names)
    const group = groups.get(suzerain) ?? []
    group.push({
      id: link.id,
      vassal: territoryName(vassal, names),
      vassalTitle: vassal.name,
      nature: link.nature,
      contested: link.nature === 'effective' && contested.has(link.vassal),
      lines: link.lines,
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
