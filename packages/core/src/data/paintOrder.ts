/**
 * The order the territories are painted in — **one function, read by the Cartographer and the atlas**, so
 * the two cannot show a different map (`s16`).
 *
 * The dev's model, 2026-10-11, from Illustrator's layers: **a territory and its vassals form a group**, the
 * suzerain at the back of it, its vassals painted over it. The stack is the tree walked depth first —
 * the top-level groups in the order of the territories list, and within a group the suzerain, then each
 * vassal's own group, in list order. So a group moves with all its vassals, and a vassal is never under
 * its suzerain.
 *
 * Replaces the atlas's former rule, every vassal over every territory owing nobody: with it, an Empire
 * brought over France still sat under France's vassals.
 */

import type { YearTerritory } from './yearFormat'

/** What {@link paintOrder} answers. */
export interface PaintOrder {
  /** Every territory's id, back to front. */
  order: string[]
  /**
   * The territories caught in a loop of homage, which no walk from a territory owing nobody can reach. They
   * are painted last, in list order, rather than lost or walked for ever — and named here so the caller
   * can say so. Always empty for a year `assembleAuthoredYear` accepted: it refuses a loop.
   */
  looped: string[]
}

/**
 * Each territory's group: the suzerain it is painted over — **the one definition of a sibling**, read by
 * `paintOrder` and by the stacking commands alike, so a Bring to Front cannot move what the map does not
 * paint as one block (review ARCH-001). A suzerain the list does not hold counts as none: the territory
 * heads its own group.
 * @param territories - the year's territories
 * @returns each id's effective suzerain, `null` for a top-level group
 */
export function effectiveSuzerains(
  territories: readonly YearTerritory[]
): Map<string, string | null> {
  const ids = new Set(territories.map((territory) => territory.id))
  return new Map(
    territories.map((territory) => [
      territory.id,
      territory.suzerain !== null && ids.has(territory.suzerain) ? territory.suzerain : null,
    ])
  )
}

/**
 * The territories, back to front.
 *
 * A suzerain the list does not hold is treated as no suzerain: the territory heads its own group. The
 * readers refuse that case on load; in the editor it is a transient state, and painting the territory is
 * better than dropping it.
 * @param territories - the year's territories, in list order — the order the stack is stored in
 * @returns the ids back to front, and those only reachable through a loop
 */
export function paintOrder(territories: readonly YearTerritory[]): PaintOrder {
  const suzerains = effectiveSuzerains(territories)
  const vassalsOf = new Map<string, string[]>()
  const roots: string[] = []
  for (const territory of territories) {
    const suzerain = suzerains.get(territory.id) ?? null
    if (suzerain === null) roots.push(territory.id)
    else {
      const vassals = vassalsOf.get(suzerain)
      if (vassals === undefined) vassalsOf.set(suzerain, [territory.id])
      else vassals.push(territory.id)
    }
  }
  const order: string[] = []
  const placed = new Set<string>()
  const walk = (id: string): void => {
    if (placed.has(id)) return
    placed.add(id)
    order.push(id)
    for (const vassal of vassalsOf.get(id) ?? []) walk(vassal)
  }
  roots.forEach(walk)
  const looped = territories.map((territory) => territory.id).filter((id) => !placed.has(id))
  looped.forEach(walk)
  return { order, looped }
}

/**
 * Each territory's place in the paint order, 0 at the back — what a caller sorts its own items by. What to
 * do with an item naming no territory of the list stays the caller's: the atlas keeps such a claim and
 * skips it later, the Cartographer leaves it out.
 * @param territories - the year's territories, in list order
 * @returns each id's rank, back to front
 */
export function paintRanks(territories: readonly YearTerritory[]): Map<string, number> {
  return new Map(paintOrder(territories).order.map((id, index) => [id, index]))
}

/**
 * A territory's vassals at any depth — its whole group below it. **The one definition of "below"**: the
 * document refuses a suzerain from it (`updateTerritory`), and the form leaves it out of the suzerain list
 * (`suzerainChoices`), so the form never offers what the document refuses (review ARCH-001, 2026-10-12).
 *
 * Read on the declared suzerains, not the effective ones: a loop already in the list stops the walk
 * rather than spinning it.
 * @param territories - the year's territories
 * @param id - whose vassals
 * @returns their ids, the territory itself not included
 */
export function vassalsOf(territories: readonly YearTerritory[], id: string): Set<string> {
  const below = new Set<string>()
  const frontier = [id]
  for (let at = frontier.pop(); at !== undefined; at = frontier.pop()) {
    for (const territory of territories) {
      if (territory.suzerain === at && territory.id !== id && !below.has(territory.id)) {
        below.add(territory.id)
        frontier.push(territory.id)
      }
    }
  }
  return below
}

/**
 * How deep a chain of homage may go: a territory owing nobody is at depth 0, its vassal at 1, and so on —
 * depth 8 is allowed, 9 refused (the dev's call, 2026-10-18, review QUAL-005 of ATLAS-253).
 *
 * **Why a limit at all**: the atlas spent one vertex attribute per homage level on its triangle fills (removed
 * 2026-12-15, the countries are image tiles since ATLAS-635), and WebGL guarantees only 16 of them. A chain deeper than
 * the shader could carry would have made the fills vanish with no error. The dev expects one or two levels in practice; 8
 * leaves room and stays clear of the hardware floor. **Enforced wherever a chain can be made** — the reader
 * (`checkRegistry`), the document (`addTerritory`, `updateTerritory`) and the form's suzerain list — so an author
 * can never save a year the reader then refuses.
 */
export const MAX_HOMAGE_DEPTH = 8

/**
 * Each territory's declared suzerain, by id — read once for a walk up the chains of homage, or for many.
 * @param territories - the year's territories
 * @returns the suzerain of each, `null` for a territory owing nobody
 */
function declaredSuzerains(
  territories: readonly YearTerritory[]
): ReadonlyMap<string, string | null> {
  return new Map(territories.map((territory) => [territory.id, territory.suzerain]))
}

/**
 * A territory's depth in its chain of homage: 0 when it owes nobody, 1 for a vassal of such a territory, and so on.
 *
 * Walks the declared suzerains. A suzerain the list does not hold ends the chain, as in
 * {@link effectiveSuzerains}; a loop already in the list stops the walk rather than spinning it, as in
 * {@link vassalsOf} — both are refused elsewhere (the readers, `updateTerritory`).
 * @param territories - the year's territories
 * @param id - whose depth; an id the list does not hold is at depth 0
 * @returns the number of suzerains above it
 */
export function homageDepth(territories: readonly YearTerritory[], id: string): number {
  return depthUnder(declaredSuzerains(territories), id)
}

/**
 * {@link homageDepth}, over the suzerains already read.
 * @param suzerainOf - each territory's declared suzerain
 * @param id - whose depth
 * @returns the number of suzerains above it
 */
function depthUnder(suzerainOf: ReadonlyMap<string, string | null>, id: string): number {
  const walked = new Set<string>([id])
  let depth = 0
  for (let at = suzerainOf.get(id) ?? null; at !== null; at = suzerainOf.get(at) ?? null) {
    if (!suzerainOf.has(at) || walked.has(at)) break
    walked.add(at)
    depth += 1
  }
  return depth
}

/**
 * How many levels of vassals hang below a territory: 0 with none, 1 with vassals only, 2 when one of them has
 * its own, and so on. Read on the declared suzerains, like {@link vassalsOf}; a loop stops the walk.
 * @param territories - the year's territories
 * @param id - whose vassals
 * @returns the depth of its deepest vassal, counted from it
 */
export function deepestVassalBelow(territories: readonly YearTerritory[], id: string): number {
  const seen = new Set<string>([id])
  let level = [id]
  let depth = 0
  for (;;) {
    const lords = new Set(level)
    const next = territories
      .filter((territory) => territory.suzerain !== null && lords.has(territory.suzerain))
      .map((territory) => territory.id)
      .filter((vassal) => !seen.has(vassal))
    if (next.length === 0) return depth
    next.forEach((vassal) => seen.add(vassal))
    level = next
    depth += 1
  }
}

/**
 * Whether making `suzerain` the lord of `territoryId` would push a chain of homage past
 * {@link MAX_HOMAGE_DEPTH} — **the territory itself or any vassal below it**, which goes down with it:
 * `homageDepth(suzerain) + 1 + deepestVassalBelow(territoryId)`. The one definition read by the document
 * (`addTerritory`, `updateTerritory`) and the form's suzerain list (`suzerainChoices`), so the form never offers
 * what the document refuses.
 * @param territories - the year's territories
 * @param territoryId - the territory whose suzerain is set, or `null` for one not created yet (no vassals)
 * @param suzerain - the suzerain proposed, or `null`
 * @returns `true` when the deepest territory of the moved group would sit deeper than the limit
 */
export function wouldExceedHomageDepth(
  territories: readonly YearTerritory[],
  territoryId: string | null,
  suzerain: string | null
): boolean {
  return homageLimit(territories, territoryId)(suzerain)
}

/**
 * {@link wouldExceedHomageDepth} for one territory against many suzerains, **the year read once**: the form asks it of
 * every territory of the year, and reading them all again for each took 60 ms at every letter typed (787 territories).
 * @param territories - the year's territories
 * @param territoryId - the territory whose suzerain is set, or `null` for one not created yet (no vassals)
 * @returns whether a suzerain proposed would push a chain past the limit
 */
export function homageLimit(
  territories: readonly YearTerritory[],
  territoryId: string | null
): (suzerain: string | null) => boolean {
  const suzerainOf = declaredSuzerains(territories)
  const below = territoryId === null ? 0 : deepestVassalBelow(territories, territoryId)
  return (suzerain) =>
    suzerain !== null && depthUnder(suzerainOf, suzerain) + 1 + below > MAX_HOMAGE_DEPTH
}
