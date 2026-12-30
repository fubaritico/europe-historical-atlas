/**
 * A **tributary**: a people or a State that pays tribute to a sovereign and is no part of his realm — the Sorbs, the
 * Avars, the Bretons beside Charlemagne's empire in 800 (the dev, 2026-12-29: the peoples of the border serve as
 * marches, *« qu'on comprenne que ça fasse vraiment une bande, mais dans un bleu plus clair »*).
 *
 * Its `suzerain` says to whom, its `status` that the bond is a tribute. What it changes in the drawing:
 *
 * - **from afar it keeps its own colour**, where a vassal wears its suzerain's (`homageLevels.ancestorAt`), and the
 *   tributaries of one sovereign are one block there, no limit told between them (`blockAt`, `splitLevel`);
 * - **its limit with the realm is a border between States** (`borderRelation`);
 * - **a people that is one is drawn as a people at every zoom** (`tribes.peopleShownFrom`), and from afar the tributary
 *   peoples of one sovereign are one ground (`pipeline/peopleStages`): *« c'était encore des tribus … pas encore des
 *   états »* (the dev, same day).
 */

import type { YearTerritory } from './yearFormat'

/** The `status` of a territory that pays tribute to its `suzerain`. */
export const TRIBUTARY_STATUS = 'tributary'

/** What the question reads of a territory: its status is absent from the shapes that never carry one. */
export type MaybeTributary = Partial<Pick<YearTerritory, 'status' | 'suzerain'>>

/**
 * Whether a territory is a tributary: its status says so, and it has someone to pay.
 * @param territory - the territory, its status and suzerain at least
 * @returns `true` when both are set
 */
export function isTributary(territory: MaybeTributary): boolean {
  return (
    territory.status === TRIBUTARY_STATUS &&
    territory.suzerain !== null &&
    territory.suzerain !== undefined
  )
}

/**
 * Whether tribute parts two territories: one side pays it below the ancestor they share, and the other does not — a
 * tributary's ground against the realm it pays, or against another's under that realm. The one rule a border's kind
 * (`borderRelation`) and the level it shows from (`homageLevels.splitLevel`) both read.
 * @param one - one side's chain of homage, its root first and itself last
 * @param other - the other side's
 * @param pays - whether a territory is a tributary
 * @returns `true` when exactly one side does; `false` between two tributaries, and between one and its own vassals
 */
export function partedByTribute(
  one: readonly string[],
  other: readonly string[],
  pays: (id: string) => boolean
): boolean {
  let shared = 0
  while (shared < one.length && one[shared] === other[shared]) shared += 1
  // A root pays nobody: only a loop of homage would put a tributary there.
  const paysBelow = (chain: readonly string[]): boolean =>
    chain.slice(Math.max(1, shared)).some(pays)
  return paysBelow(one) !== paysBelow(other)
}
