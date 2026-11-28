/**
 * Which polities the atlas's general map shows, and into which one each of the others is folded (CARTO-588,
 * `files/plans/atlas/vassal-lod.md`, the dev's rule of 2026-11-28).
 *
 * **Only the depth in the homage chain counts**, never the size (the dev: *« oublie la notion de la taille, c'est la
 * profondeur de vassalité qui est importante »*):
 *
 * | depth | shown |
 * | --- | --- |
 * | 0, a sovereign, and 1, its direct vassal | always — no box, the field is not read |
 * | 2 | by its box; unsaid, **when its direct suzerain is a kingdom** — a king under the emperor holds the place the king of France holds, so his vassals hold Normandy's |
 * | 3 and deeper | by its box; unsaid, no |
 *
 * **The default at depth 2 reads the suzerain's rank, not the sovereign's**: the dev's table says « the empire » for the
 * sovereign above the king, and the registry of 1200 gives the Holy Roman Empire no rank at all (measured 2026-11-28),
 * so the rule would have hidden Bohemia's vassals on a blank field. A king's direct vassal is what the table shows.
 *
 * Shared by the atlas's fold (`data/atlasFold`) and the Cartographer's form, so the box and the map cannot disagree.
 */

import { homageLevels } from './homageLevels'

import type { PolityRank } from './ranks'
import type { YearPolity } from './yearFormat'

/** The rank whose direct vassals the general map shows by default, even under an emperor — one of core's list. */
const KINGDOM_RANK: PolityRank = 'kingdom'

/** The first depth of homage at which a polity carries the box: a sovereign and its direct vassals have none. */
const FIRST_FOLDABLE_DEPTH = 2

/** What the display rule needs of a polity. */
export type DisplayedPolity = Pick<YearPolity, 'id' | 'suzerain' | 'rank' | 'showInAtlas'>

/** A year's display on the general map, read once, answering by polity id. */
export interface AtlasDisplay {
  /**
   * Whether the polity carries the box « Montrer dans l'atlas ».
   * @param id - the polity
   * @returns `true` from the second rank of homage down
   * @throws when the id names no polity of the year
   */
  hasBox: (id: string) => boolean
  /**
   * Whether the general map shows the polity: its box when it has one and the author used it, the rule otherwise.
   * @param id - the polity
   * @returns `true` when it is shown, `false` when it is folded
   * @throws when the id names no polity of the year
   */
  isShown: (id: string) => boolean
  /**
   * The polity a folded one is folded into: the first shown above it in the chain.
   * @param id - the polity
   * @returns that suzerain's id — the polity's own when it is shown
   * @throws when the id names no polity of the year
   */
  receiverOf: (id: string) => string
}

/**
 * Read a year's display on the general map.
 * @param polities - the year's polities, each with its suzerain, its rank and its box
 * @param report - where a loop of homage is said (`homageLevels`); the console, as an error, by default
 * @returns whether each polity has the box, whether it is shown, and the polity it is folded into
 */
export function atlasDisplay(
  polities: readonly DisplayedPolity[],
  report?: (message: string) => void
): AtlasDisplay {
  const byId = new Map(polities.map((polity) => [polity.id, polity]))
  const levels = report === undefined ? homageLevels(polities) : homageLevels(polities, report)

  const depthOf = (id: string): number => levels.chainOf(id).length - 1
  const hasBox = (id: string): boolean => depthOf(id) >= FIRST_FOLDABLE_DEPTH

  const shownByDefault = (id: string): boolean => {
    const chain = levels.chainOf(id)
    const depth = chain.length - 1
    if (depth < FIRST_FOLDABLE_DEPTH) return true
    if (depth > FIRST_FOLDABLE_DEPTH) return false
    // The chain runs root first, itself last: its direct suzerain is the one before it.
    const suzerain = chain[chain.length - 2]
    return suzerain !== undefined && byId.get(suzerain)?.rank === KINGDOM_RANK
  }

  const isShown = (id: string): boolean => {
    if (!hasBox(id)) return true
    return byId.get(id)?.showInAtlas ?? shownByDefault(id)
  }

  const receiverOf = (id: string): string => {
    const chain = levels.chainOf(id)
    // From itself up: a sovereign is always shown, so the walk ends at the root at the latest.
    for (let at = chain.length - 1; at >= 0; at -= 1) {
      const candidate = chain[at]
      if (candidate !== undefined && isShown(candidate)) return candidate
    }
    return id
  }

  return { hasBox, isShown, receiverOf }
}
