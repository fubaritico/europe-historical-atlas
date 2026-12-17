/**
 * The territory each territory answers to in a year, by an effective subjection (CARTO-736): what the Cartographer's
 * « Importer des pays » lays the territories of the CMS out by, each vassal under its suzerain, and what an imported
 * polity's suzerain is.
 *
 * The CMS ties **titles** to one another (a person holding a territory over a period), never territories: a link holds
 * in a year when its date covers it (`dateCoversYear`), and its two titles give their territories. A homage alone is
 * not followed, as the chains do not follow it (`data/linkNature`). **Two readings are kept, never one chosen**: a
 * territory the sources put under two suzerains that year gets both, and the reader of the result decides what to show.
 */

import { dateCoversYear } from '../time/dateOverlap'

import type { ContentHierarchy } from '../data/contentFormat'

/**
 * The suzerain territories of each territory in a year.
 * @param hierarchy - every link of the base and the titles they name (`links.json`)
 * @param year - the year
 * @returns by territory number, the numbers of the territories it answers to that year, ascending — absent for a
 *   territory no effective link covers that year, or whose links all say it answers to no one; a title with no
 *   territory, and a link to its own territory, give nothing
 */
export function territorySuzerains(
  hierarchy: ContentHierarchy,
  year: number
): Map<number, number[]> {
  const territoryOf = new Map(hierarchy.titles.map(({ id, territory }) => [id, territory]))
  const out = new Map<number, Set<number>>()
  for (const link of hierarchy.links) {
    if (link.nature !== 'effective' || link.suzerain === null || !dateCoversYear(link.date, year))
      continue
    const vassal = territoryOf.get(link.vassal)
    const suzerain = territoryOf.get(link.suzerain)
    if (vassal === undefined || suzerain === undefined || vassal === suzerain) continue
    const above = out.get(vassal) ?? new Set<number>()
    above.add(suzerain)
    out.set(vassal, above)
  }
  return new Map([...out].map(([vassal, above]) => [vassal, [...above].sort((a, b) => a - b)]))
}
