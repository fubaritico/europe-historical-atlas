import {
  chainPaths,
  distinctPaths,
  hierarchyChain,
} from '@europe-historical-atlas/core/data/hierarchyChain'
import {
  authorityElementIndex,
  territoryChain,
  territoryPaths,
} from '@europe-historical-atlas/core/data/territoryChain'

import { hierarchyLinkOf } from '../fields/hierarchyLinkOf'
import { sovereignLinkOf } from '../fields/sovereignLinkOf'

import type { LinkRow, SheetChange, SheetRow, TitleRow } from './rechainPlan'
import type { HierarchyLink } from '@europe-historical-atlas/core/data/hierarchyChain'
import type { AuthorityElement } from '@europe-historical-atlas/core/data/territoryChain'

/**
 * The rechaining's proof (CMS-776, step 5): for each city's sheet, the chain the old model gave — its title's links,
 * followed title by title and read as territories — beside the chain the elements give, from the territory it is put
 * under. Every sheet whose two readings differ is listed; the historian reads why.
 */

/** A sheet whose two chains differ. */
export interface ChainGap {
  /** The sheet. */
  readonly sheet: number
  /** Its year. */
  readonly year: number
  /** The old chain's paths, as territories: « 12>40>7 sovereign ». */
  readonly before: readonly string[]
  /** The new chain's paths. */
  readonly after: readonly string[]
}

/**
 * The old model's links as `core`'s title chain reads them: the effective links, and a title ticked « souverain » as
 * the end of its chain.
 * @param titles - the titles
 * @param links - the links
 * @returns the links of the old chain
 */
function oldLinks(titles: readonly TitleRow[], links: readonly LinkRow[]): HierarchyLink[] {
  const fromLinks = links.map((link) => hierarchyLinkOf({ ...link, answersTo: 'suzerain' }))
  const fromTitles = titles.map((title) => sovereignLinkOf(title))
  return [...fromLinks, ...fromTitles].filter((link): link is HierarchyLink => link !== null)
}

/**
 * The paths of the old chain of a title at a year, read as territories.
 * @param title - the sheet's title
 * @param year - the sheet's year
 * @param links - the old chain's links
 * @param territoryOf - each title's territory
 * @returns the paths, each « territories end », sorted
 */
function oldPaths(
  title: number,
  year: number,
  links: readonly HierarchyLink[],
  territoryOf: ReadonlyMap<string, number | null>
): string[] {
  const paths = distinctPaths(chainPaths(hierarchyChain(String(title), year, links)))
  const read = paths.map(
    (path) => `${path.titles.map((t) => String(territoryOf.get(t) ?? '?')).join('>')} ${path.end}`
  )
  return [...new Set(read)].sort()
}

/**
 * The sheets whose old and new chains differ.
 * @param titles - every title
 * @param links - every link
 * @param sheets - every sheet
 * @param changes - the territory each sheet is put under
 * @param elements - the elements, as `core` reads them
 * @returns the sheets that differ, with both readings
 */
export function chainGaps(
  titles: readonly TitleRow[],
  links: readonly LinkRow[],
  sheets: readonly SheetRow[],
  changes: readonly SheetChange[],
  elements: readonly AuthorityElement[]
): ChainGap[] {
  const before = oldLinks(titles, links)
  const territoryOf = new Map(titles.map((title) => [String(title.id), title.territory]))
  const index = authorityElementIndex(elements)
  const sheetById = new Map(sheets.map((sheet) => [sheet.id, sheet]))
  const gaps: ChainGap[] = []
  for (const change of changes) {
    const sheet = sheetById.get(change.id)
    if (sheet?.holderTitle == null || sheet.year === null) continue
    const was = oldPaths(sheet.holderTitle, sheet.year, before, territoryOf)
    const now = territoryPaths(territoryChain(index, change.territory, sheet.year))
      .map((path) => `${path.territories.join('>')} ${path.end}`)
      .sort()
    if (was.join('|') !== now.join('|'))
      gaps.push({ sheet: sheet.id, year: sheet.year, before: was, after: now })
  }
  return gaps
}
