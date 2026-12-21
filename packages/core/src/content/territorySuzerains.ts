/**
 * The territory each territory answers to in a year (CARTO-736): what the Cartographer's « Importer des pays » lays the
 * territories of the CMS out by, each vassal under its suzerain, and what an imported polity's suzerain is.
 *
 * The CMS ties **titles** to one another (a person holding a territory over a period), never territories: a link holds
 * in a year when its date covers it (`dateCoversYear`), and its two titles give their territories. **The rules are the
 * research's** (REPO-765, the dev, 2026-12-21: the chain is the territories', the persons and the nature of a bond a
 * bonus that reinforces):
 * - **an independent territory is independent**: a link of the year saying it answers to no one, or a title of it
 *   ticked « souverain » over the year, sets it at the top, whatever else is read of it;
 * - **a homage says a dependence**: followed when nothing else is read;
 * - **an effective subjection reinforces**: when the year holds both, the effective suzerains are kept, the homages
 *   left out.
 * **Two readings are kept, never one chosen**: a territory the sources put under two suzerains of the same strength that
 * year gets both, and the reader of the result decides what to show.
 */

import { dateCoversYear } from '../time/dateOverlap'

import type { ContentHierarchy } from '../data/contentFormat'

/**
 * Add a territory to the set a vassal's readings keep.
 * @param readings - by vassal territory, the suzerain territories read
 * @param vassal - the vassal's territory
 * @param suzerain - the suzerain's territory
 */
function read(readings: Map<number, Set<number>>, vassal: number, suzerain: number): void {
  const above = readings.get(vassal) ?? new Set<number>()
  above.add(suzerain)
  readings.set(vassal, above)
}

/** What the links of a year read: the suzerains by strength, and the territories they say answer to no one. */
interface YearReadings {
  /** By vassal territory, the suzerain territories of its effective subjections. */
  readonly effective: Map<number, Set<number>>
  /** By vassal territory, the suzerain territories of its homages. */
  readonly homage: Map<number, Set<number>>
  /** The territories known independent that year: a title ticked « souverain », or a link to no one. */
  readonly independent: Set<number>
}

/**
 * The territories a title ticked « souverain » over the year makes independent.
 * @param hierarchy - the titles, with their « souverain » dates
 * @param year - the year
 * @returns the territories of those titles
 */
function sovereignTerritories(hierarchy: ContentHierarchy, year: number): Set<number> {
  const independent = new Set<number>()
  for (const { territory, sovereign } of hierarchy.titles) {
    if (territory !== undefined && sovereign !== undefined && dateCoversYear(sovereign, year))
      independent.add(territory)
  }
  return independent
}

/**
 * Read the links of a year into suzerains by strength and independent territories.
 * @param hierarchy - every link of the base and the titles they name
 * @param year - the year
 * @returns the year's readings
 */
function readYear(hierarchy: ContentHierarchy, year: number): YearReadings {
  const territoryOf = new Map(hierarchy.titles.map(({ id, territory }) => [id, territory]))
  const effective = new Map<number, Set<number>>()
  const homage = new Map<number, Set<number>>()
  const independent = sovereignTerritories(hierarchy, year)
  for (const link of hierarchy.links) {
    if (!dateCoversYear(link.date, year)) continue
    const vassal = territoryOf.get(link.vassal)
    if (vassal === undefined) continue
    if (link.suzerain === null) {
      independent.add(vassal)
      continue
    }
    const suzerain = territoryOf.get(link.suzerain)
    if (suzerain === undefined || vassal === suzerain) continue
    read(link.nature === 'effective' ? effective : homage, vassal, suzerain)
  }
  return { effective, homage, independent }
}

/**
 * The suzerain territories of each territory in a year.
 * @param hierarchy - every link of the base and the titles they name (`links.json`), a title ticked « souverain » with
 *   its dates
 * @param year - the year
 * @returns by territory number, the numbers of the territories it answers to that year, ascending — its effective
 *   suzerains, else its homages; absent for a territory no link of the year puts under another, and for one known
 *   independent that year; a title with no territory, and a link to its own territory, give nothing
 */
export function territorySuzerains(
  hierarchy: ContentHierarchy,
  year: number
): Map<number, number[]> {
  const { effective, homage, independent } = readYear(hierarchy, year)
  const out = new Map<number, number[]>()
  for (const vassal of new Set([...effective.keys(), ...homage.keys()])) {
    if (independent.has(vassal)) continue
    const above = effective.get(vassal) ?? homage.get(vassal) ?? new Set<number>()
    out.set(
      vassal,
      [...above].sort((a, b) => a - b)
    )
  }
  return out
}
