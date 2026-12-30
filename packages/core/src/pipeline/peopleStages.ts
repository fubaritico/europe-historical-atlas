/**
 * What is drawn of a year's peoples at each display level of homage (the dev, 2026-12-29, on the Khazars and their nine
 * vassal tribes: from afar *« tout est ensemble »*, close up *« séparé … avec chacun son style »*, as the countries).
 *
 * **From afar a people and the peoples that owe it are one ground** — the suzerain's colour and style, one limit round
 * them all; from its own level each is drawn apart. The levels are the countries' (`HomageLevels.ancestorAt`), so a
 * people and a country come apart at the same zoom.
 *
 * **The tributary peoples of one sovereign are one ground from afar too** (`HomageLevels.blockAt`, the peoples of
 * Charlemagne's border in 800), in the first one's colour and style.
 *
 * **A people under a country is not drawn here before its level** (`peopleShownFrom`, ATLAS-828): it is in the country's
 * fill. **A country under a people is no part of the ground**: it keeps its fill, in the people's colour.
 */

import { uncolouredIds } from '../data/territoryColours'
import { peopleShownFrom, unfilledIds } from '../data/tribes'

import type { HomageLevels } from '../data/homageLevels'
import type { YearTerritory } from '../data/yearFormat'

/** One ground drawn over a run of display levels. */
export interface PeopleStage {
  /** The people whose colour and style it wears — of tributaries drawn as one, the first in the order they are drawn. */
  readonly territory: string
  /** The peoples whose ground it is — the one alone, or a suzerain and those folded into it. */
  readonly members: readonly string[]
  /** The display level it is drawn from. */
  readonly from: number
  /** The display level it gives way at; `null` when it lasts. */
  readonly until: number | null
}

/**
 * The grounds shown at one display level: the peoples drawn there, by the one whose colour each wears.
 * @param drawn - the peoples that have a colour, in the order they are drawn
 * @param unfilled - every territory of the year drawn with no fill
 * @param homage - the year's homage read as levels
 * @param level - the display level
 * @returns each ground's members, by the people it is drawn as
 */
function groundsAt(
  drawn: ReadonlySet<string>,
  unfilled: ReadonlySet<string>,
  homage: HomageLevels,
  level: number
): Map<string, string[]> {
  const blocks = new Map<string, string[]>()
  for (const id of drawn) {
    if (level < peopleShownFrom(id, unfilled, homage)) continue
    const above = homage.ancestorAt(id, level)
    const block = homage.blockAt(id, level)
    // A suzerain that is no people, or that has no colour, has no ground here to be folded into.
    const ground = block !== above || drawn.has(above) ? block : id
    blocks.set(ground, [...(blocks.get(ground) ?? []), id])
  }
  // Tributaries as one ground go by no territory's id: the first of them stands for all, never a people under one.
  const headOf = (ground: string, members: readonly string[]): string =>
    drawn.has(ground)
      ? ground
      : (members.find((id) => homage.ancestorAt(id, level) === id) ?? members[0] ?? ground)
  return new Map([...blocks].map(([ground, members]) => [headOf(ground, members), members]))
}

/**
 * The peoples a year draws: those with ground and a colour, in the order the ground is laid — the one list the map and
 * its banner read, since the first of a block gives it its colour.
 * @param regions - the year's regions, in the order they are drawn
 * @param territories - the year's territories
 * @returns their ids, in that order
 */
export function drawnPeoples(
  regions: readonly { readonly territoryId?: string | undefined }[],
  territories: readonly YearTerritory[]
): Set<string> {
  const unfilled = unfilledIds(territories)
  const uncoloured = uncolouredIds(territories)
  return new Set(
    regions.flatMap(({ territoryId }) =>
      territoryId !== undefined && unfilled.has(territoryId) && !uncoloured.has(territoryId)
        ? [territoryId]
        : []
    )
  )
}

/**
 * Every ground a year's peoples are drawn as, each over the levels it lasts.
 * @param drawn - the peoples that have a colour, in the order they are drawn
 * @param unfilled - every territory of the year drawn with no fill (`unfilledIds`)
 * @param homage - the year's homage read as levels
 * @returns the stages, the farthest first; one per people, at every level, for a year whose peoples owe nobody
 */
export function peopleStages(
  drawn: ReadonlySet<string>,
  unfilled: ReadonlySet<string>,
  homage: HomageLevels
): PeopleStage[] {
  const ended: PeopleStage[] = []
  let open = new Map<string, PeopleStage>()
  for (let level = 0; level <= homage.deepest; level += 1) {
    const next = new Map<string, PeopleStage>()
    for (const [territory, members] of groundsAt(drawn, unfilled, homage, level)) {
      const before = open.get(territory)
      const same = before?.members.join('\n') === members.join('\n')
      next.set(
        territory,
        before && same ? before : { territory, members, from: level, until: null }
      )
    }
    // A ground the next level draws otherwise, or no more, ends there.
    for (const [territory, stage] of open)
      if (next.get(territory) !== stage) ended.push({ ...stage, until: level })
    open = next
  }
  return [...ended, ...open.values()]
}
