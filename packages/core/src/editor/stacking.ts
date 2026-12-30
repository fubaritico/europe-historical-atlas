/**
 * The stacking commands — Illustrator's *Object › Arrange*, as `s16` asks for them: Bring to Front,
 * Bring Forward, Send Backward, Send to Back.
 *
 * **Among siblings only**, the dev's group model of 2026-10-11: a territory moves among the territories that
 * owe the same suzerain — or among the top-level groups when it owes nobody — and its vassals move with
 * it, because `paintOrder` paints a group as a block. A vassal can therefore never go under its
 * suzerain: they are never siblings.
 *
 * **The order lives in the territories list**, which the file keeps through a save (`s16`, step 0). A move
 * permutes the siblings among the slots they already occupy in that list, so no other territory moves.
 */

import { effectiveSuzerains } from '../data/paintOrder'

import type { YearDocument } from '../data/yearDocument'
import type { YearTerritory } from '../data/yearFormat'

/** Illustrator's four Arrange commands, front first. */
export const STACKING_MOVES = ['front', 'forward', 'backward', 'back'] as const

/** One of {@link STACKING_MOVES}. */
export type StackingMove = (typeof STACKING_MOVES)[number]

/**
 * The positions, in the territories list, of a territory's siblings — itself included — back to front.
 *
 * Siblings share an effective suzerain — `effectiveSuzerains`, the definition `paintOrder` groups by.
 * @param doc - the document
 * @param territoryId - whose siblings
 * @returns their indices in `doc.territories`, in list order; empty when the territory is not in the list
 */
function siblingSlots(doc: YearDocument, territoryId: string): number[] {
  const suzerains = effectiveSuzerains(doc.territories)
  if (!suzerains.has(territoryId)) return []
  const own = suzerains.get(territoryId)
  return doc.territories.flatMap((held, index) => (suzerains.get(held.id) === own ? [index] : []))
}

/**
 * Where a sibling at `from` lands after a move, among `count` siblings — for the territories, and for the reference images
 * (`imageStacking.ts`, CARTO-708).
 * @param from - its rank among them, 0 being the back
 * @param count - how many siblings there are
 * @param move - the command
 * @returns its new rank
 */
export function destination(from: number, count: number, move: StackingMove): number {
  if (move === 'front') return count - 1
  if (move === 'back') return 0
  if (move === 'forward') return Math.min(from + 1, count - 1)
  return Math.max(from - 1, 0)
}

/**
 * Which moves would change anything for a territory — what the menu enables (`s16`: a command that would
 * change nothing is disabled).
 * @param doc - the document
 * @param territoryId - whose place
 * @returns per move, whether it would move the territory among its siblings
 */
export function availableMoves(
  doc: YearDocument,
  territoryId: string
): Record<StackingMove, boolean> {
  const slots = siblingSlots(doc, territoryId)
  const from = slots.findIndex((slot) => doc.territories[slot]?.id === territoryId)
  const moves = (move: StackingMove): boolean =>
    from >= 0 && destination(from, slots.length, move) !== from
  return {
    front: moves('front'),
    forward: moves('forward'),
    backward: moves('backward'),
    back: moves('back'),
  }
}

/**
 * Move a territory among its siblings, its vassals with it.
 * @param doc - the document to edit
 * @param territoryId - which territory
 * @param move - the command
 * @returns `false` when the territory is unknown or the move would change nothing — and nothing moved
 */
export function restack(doc: YearDocument, territoryId: string, move: StackingMove): boolean {
  return moveAmongSiblings(doc, territoryId, (others, from) =>
    destination(from, others.length + 1, move)
  )
}

/**
 * Move a territory to a new rank among its siblings, its vassals with it — the siblings permuted among the slots they
 * already hold, so no other territory moves (review ARCH-001: one permutation for the commands and the drop).
 * @param doc - the document to edit
 * @param territoryId - which territory
 * @param rankOf - its new rank, back to front, given its siblings without it and its old rank; `null` to refuse
 * @returns `false` when the territory is unknown, refused, or stays where it was — and nothing moved
 */
function moveAmongSiblings(
  doc: YearDocument,
  territoryId: string,
  rankOf: (others: readonly YearTerritory[], from: number) => number | null
): boolean {
  const slots = siblingSlots(doc, territoryId)
  const siblings = slots.flatMap((slot) => {
    const territory = doc.territories[slot]
    return territory === undefined ? [] : [territory]
  })
  const from = siblings.findIndex((territory) => territory.id === territoryId)
  const [moved] = from < 0 ? [] : siblings.splice(from, 1)
  if (moved === undefined) return false
  const to = rankOf(siblings, from)
  if (to === null || to === from) return false
  siblings.splice(to, 0, moved)
  slots.forEach((slot, rank) => {
    const territory = siblings[rank]
    if (territory !== undefined) doc.territories[slot] = territory
  })
  return true
}

/** Which side of a sibling a territory is put on: in front of it, or behind it (CARTO-457). */
export type StackingSide = 'front' | 'back'

/**
 * Whether two territories are siblings — they owe the same suzerain, or both nobody — the only ones a territory is ranged
 * among (the dev, 2026-11-16: *« c'est un déplacement entre siblings »*).
 * @param doc - the document
 * @param a - one territory's id
 * @param b - the other's
 * @returns whether both are in the list and share an effective suzerain
 */
export function areSiblings(doc: YearDocument, a: string, b: string): boolean {
  const suzerains = effectiveSuzerains(doc.territories)
  return suzerains.has(a) && suzerains.has(b) && suzerains.get(a) === suzerains.get(b)
}

/**
 * Put a territory just in front of, or just behind, one of its siblings, its vassals with it — the drop of a row dragged
 * in `{Territories}` (CARTO-457).
 * @param doc - the document to edit
 * @param territoryId - the territory dragged
 * @param besideId - the sibling it is dropped on
 * @param side - in front of it, or behind it
 * @returns `false` when the two are not siblings, are one, or the move would change nothing — and nothing moved
 */
export function restackBeside(
  doc: YearDocument,
  territoryId: string,
  besideId: string,
  side: StackingSide
): boolean {
  if (territoryId === besideId || !areSiblings(doc, territoryId, besideId)) return false
  return moveAmongSiblings(doc, territoryId, (others) => {
    const at = others.findIndex((territory) => territory.id === besideId)
    if (at < 0) return null
    // The list is back to front: in front of a sibling is just after it
    return side === 'front' ? at + 1 : at
  })
}
