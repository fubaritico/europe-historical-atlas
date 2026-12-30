/**
 * Homage as a level of detail — what the atlas shows of a year's vassals at each zoom (ATLAS-253,
 * `files/plans/atlas/vassal-lod.md`, the dev's idea of 2026-10-18).
 *
 * **The level of a territory** is its depth in the homage chain: 0 owes nobody, 1 owes a level-0 territory, and
 * so on. **A display level L** is what the zoom shows: a territory of depth `d` wears the colour of its
 * ancestor at depth `min(L, d)` — so a sub-vassal goes through its direct suzerain's colour before its own,
 * never straight from the root's. **A border's split level** is the first L at which its two sides wear
 * different colours, which is the length of the chains' common prefix: 0 between two independent realms,
 * `k + 1` between two territories whose deepest shared ancestor sits at depth `k` — a vassal and its own
 * suzerain included, the suzerain being that shared ancestor.
 *
 * **A tributary is no part of its suzerain's realm** (`data/tributary`): it wears its own colour from level 0, and what
 * hangs under it wears its. Its chain still names the suzerain. Two tributaries of one suzerain are close shades of one
 * colour: from afar no limit is told between them, though each wears its own — their split level is the one they come
 * apart at (`blockAt`).
 *
 * **Every suzerain is in the registry**: `assembleAuthoredYear` (`data/yearConsistency`, `checkRegistry`)
 * refuses a year whose territory owes an id no entry holds, so nothing here substitutes for one. Asked
 * anyway, the chain walk asks for that id's own chain and throws — a defect said, never a root guessed.
 *
 * **A loop of homage** is refused at input too, by the same check and by the Cartographer's form; a file
 * edited by hand is the one way to meet one here. It is broken where it repeats: each territory on the loop
 * is read as its own root, the territories hanging under it keep their chain down to it, and the loop is said
 * once per derivation — a hang has no message, and a guessed suzerain would paint one realm in another's
 * colour.
 */

import { isTributary, partedByTribute } from './tributary'

import type { YearTerritory } from './yearFormat'

/** A year's homage, read once, answering by territory id. */
export interface HomageLevels {
  /**
   * A territory's chain, its root first and itself last.
   * @param id - the territory
   * @returns the ids from the root down to it
   * @throws when the id names no territory of the year — every id the atlas asks about comes from a claim or
   *   a region the reader matched against the registry, so a miss is a defect
   */
  chainOf: (id: string) => readonly string[]
  /**
   * The territory whose colour a territory wears at a display level.
   * @param id - the territory
   * @param level - the display level, `0` and up
   * @returns its ancestor at depth `min(level, depth)` — itself at or past its own depth, and never one above the
   *   deepest tributary of its chain
   */
  ancestorAt: (id: string, level: number) => string
  /**
   * The block a territory is part of at a display level: the ground whose edges are shaded together.
   * @param id - the territory
   * @param level - the display level
   * @returns {@link HomageLevels.ancestorAt}'s territory, or, before a tributary's own depth, one key for every tributary
   *   of its suzerain — a key, never a territory's id
   */
  blockAt: (id: string, level: number) => string
  /**
   * The first display level at which two territories are told apart: in two colours, or — two tributaries of one
   * suzerain, each in its own from the start — in two blocks ({@link HomageLevels.blockAt}).
   * @param a - one side of the border
   * @param b - the other side
   * @returns `0` for two roots apart, `k + 1` when their deepest shared ancestor sits at depth `k`; `0` too between a
   *   tributary's ground and the realm it pays, or another's under it
   */
  splitLevel: (a: string, b: string) => number
  /** The deepest depth of the year — the last display level that changes anything. */
  deepest: number
}

/**
 * The territories that sit on a loop of homage.
 * @param suzerainOf - each territory's declared suzerain
 * @returns the ids on a loop; empty for any year the reader accepted
 */
function loopMembers(suzerainOf: ReadonlyMap<string, string | null>): Set<string> {
  const onLoop = new Set<string>()
  const settled = new Set<string>()
  for (const start of suzerainOf.keys()) {
    const path: string[] = []
    const onPath = new Map<string, number>()
    let current: string | null | undefined = start
    while (current !== null && current !== undefined && !settled.has(current)) {
      const seenAt = onPath.get(current)
      if (seenAt !== undefined) {
        for (const id of path.slice(seenAt)) onLoop.add(id)
        break
      }
      onPath.set(current, path.length)
      path.push(current)
      current = suzerainOf.get(current)
    }
    for (const id of path) settled.add(id)
  }
  return onLoop
}

/**
 * Climb from a territory to the first territory whose chain is already read, or to a root — a loop member being
 * one. Iterative, so a long chain cannot overflow the stack.
 * @param id - where to start
 * @param suzerainOf - each territory's declared suzerain
 * @param onLoop - the territories on a loop, each read as its own root
 * @param chains - the chains already read
 * @returns the territories climbed, the start first, and the chain they hang from (empty under a root)
 * @throws when a suzerain names no territory of the year — refused by the reader, so a defect
 */
function climb(
  id: string,
  suzerainOf: ReadonlyMap<string, string | null>,
  onLoop: ReadonlySet<string>,
  chains: ReadonlyMap<string, readonly string[]>
): { climbed: string[]; base: readonly string[] } {
  const climbed: string[] = []
  let current = id
  for (;;) {
    climbed.push(current)
    const suzerain = onLoop.has(current) ? null : (suzerainOf.get(current) ?? null)
    if (suzerain === null) return { climbed, base: [] }
    const above = chains.get(suzerain)
    if (above !== undefined) return { climbed, base: above }
    if (!suzerainOf.has(suzerain))
      throw new Error(
        `[atlas] "${current}" owes "${suzerain}", which names no territory of the year`
      )
    current = suzerain
  }
}

/**
 * A memoised reader of chains, root first.
 * @param suzerainOf - each territory's declared suzerain
 * @param onLoop - the territories on a loop, each read as its own root
 * @returns the chain of a territory, by id
 */
function chainReader(
  suzerainOf: ReadonlyMap<string, string | null>,
  onLoop: ReadonlySet<string>
): (id: string) => readonly string[] {
  const chains = new Map<string, readonly string[]>()
  return (id: string): readonly string[] => {
    const known = chains.get(id)
    if (known !== undefined) return known
    if (!suzerainOf.has(id)) throw new Error(`[atlas] "${id}" names no territory of the year`)
    const { climbed, base } = climb(id, suzerainOf, onLoop, chains)
    // Built back down, so every territory climbed past is read once and kept.
    let chain = base
    for (let at = climbed.length - 1; at >= 0; at -= 1) {
      const territory = climbed[at]
      if (territory === undefined) continue
      chain = [...chain, territory]
      chains.set(territory, chain)
    }
    return chain
  }
}

/**
 * Read a year's homage as levels of detail.
 * @param territories - the year's territories, each with its suzerain
 * @param report - where a loop of homage is said; the console, as an error, in the application
 * @returns the chains, the colour-bearer at a level, the split level of a pair and the deepest level
 */
export function homageLevels(
  territories: readonly (Pick<YearTerritory, 'id' | 'suzerain'> &
    Partial<Pick<YearTerritory, 'status'>>)[],
  report: (message: string) => void = (message) => {
    console.error(message)
  }
): HomageLevels {
  const suzerainOf = new Map(territories.map((territory) => [territory.id, territory.suzerain]))
  const onLoop = loopMembers(suzerainOf)
  if (onLoop.size > 0)
    report(
      `[atlas] homage forms a loop through ${[...onLoop].map((id) => `"${id}"`).join(', ')}; each is read as its own root.`
    )

  const chainOf = chainReader(suzerainOf, onLoop)

  const tributaries = new Set(territories.filter(isTributary).map((territory) => territory.id))
  /**
   * The depth of the deepest tributary of a chain: no level shows the territory as one above it.
   * @param chain - the territory's chain, root first
   * @returns the depth, `0` for none
   */
  const apartFrom = (chain: readonly string[]): number =>
    Math.max(
      0,
      chain.findLastIndex((id) => tributaries.has(id))
    )

  let deepest = 0
  for (const territory of territories) deepest = Math.max(deepest, chainOf(territory.id).length - 1)

  const ancestorAt = (id: string, level: number): string => {
    const chain = chainOf(id)
    const at = Math.max(apartFrom(chain), Math.min(Math.floor(level), chain.length - 1))
    // `at` is inside the chain, which holds the territory itself at least.
    return chain[at] ?? id
  }

  return {
    chainOf,
    deepest,
    ancestorAt,
    blockAt(id: string, level: number): string {
      const chain = chainOf(id)
      const apart = apartFrom(chain)
      // JSON of a list: no registry id reads so.
      if (level < apart) return JSON.stringify(['tributaries', chain[apart - 1]])
      return ancestorAt(id, level)
    },
    splitLevel(a: string, b: string): number {
      const one = chainOf(a)
      const other = chainOf(b)
      const shorter = Math.min(one.length, other.length)
      let prefix = 0
      while (prefix < shorter && one[prefix] === other[prefix]) prefix += 1
      // One side pays tribute below the shared ancestor and the other does not: two colours from the first level.
      return partedByTribute(one, other, (id) => tributaries.has(id)) ? 0 : prefix
    },
  }
}
