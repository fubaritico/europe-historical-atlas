import {
  coveringRun,
  runCover,
  segmentKey,
} from '@europe-historical-atlas/core/data/borderOverrides'
import { isRingOpen, ringSegments, segmentCount } from '@europe-historical-atlas/core/data/outlines'

import type { Segment } from '@europe-historical-atlas/core/data/borderOverrides'
import type { YearDocument } from '@europe-historical-atlas/core/data/yearDocument'

/**
 * What `{Line}` reads of a selection (`s13`, *one marquee, two things to do with it*): the segments
 * between the white arrow's selected anchors, whom they separate, and how they are dressed now.
 *
 * Pure, so the panel is a view over it and every rule here is exercised with a literal.
 */

/** A selection, read for `{Line}`. */
export interface LineSelection {
  /** The segments between consecutive selected anchors, on any territory's ring — the target's first. */
  segments: Segment[]
  /**
   * The one neighbour every selected segment is shared with — what *"the whole border"* means — or `null`
   * when the segments run against several, or against nobody.
   */
  neighbour: string | null
  /** The hand every selected segment carries by a run override, `null` when none carries one. */
  hand: string | null
  /** Whether the segments carry different hands — then `hand` is `null` and no pattern reads as chosen. */
  mixed: boolean
  /** The ink every selected segment carries by a run override, `null` when none or not all alike (CARTO-665). */
  color: string | null
  /** The weight every selected segment carries by a run override, `null` when none or not all alike (CARTO-665). */
  weight: number | null
  /** The opacity every selected segment carries by a run override, `null` when none or not all alike (2026-12-08). */
  opacity: number | null
  /** Whether every selected segment is laid close up only by a run override, `null` when none or not all alike. */
  closeUpOnly: boolean | null
}

/**
 * The segments whose two ends are both selected, on any territory's ring — the ring's closing segment included.
 *
 * **Any ring, not the target's alone** (the dev, 2026-12-07: *"ça doit surcharger le tracé ou le morceau de tracé
 * sélectionné, quel qu'il soit"*): a suzerain aimed at shows its extent, and the outline the arrow selects there is
 * mostly its vassals' rings — the Holy Roman Empire of 1200 holds twelve small rings of its own. Read on the target's
 * rings only, a marquee on the Empire's outline found no segment and `{Line}` stayed silent. The arrow only selects
 * the handles it shows, so what is read here is what the author sees selected. The target's rings are walked first,
 * so a segment it holds reads in its ring order.
 * @param doc - the document
 * @param target - the territory the arrow acts on
 * @param selected - the selected anchors
 * @returns the segments, the target's in ring order first
 */
export function selectedSegments(
  doc: YearDocument,
  target: string,
  selected: readonly number[]
): Segment[] {
  const chosen = new Set(selected)
  const out: Segment[] = []
  const seen = new Set<string>()
  const claims = [
    ...doc.claims.filter((claim) => claim.territory === target),
    ...doc.claims.filter((claim) => claim.territory !== target),
  ]
  for (const claim of claims) {
    for (const [position, ring] of claim.rings.entries())
      ring.forEach((a, at) => {
        // An open outline's two ends are joined by no segment to dress (open-outlines.md).
        if (at >= segmentCount(ring, isRingOpen(claim, position))) return
        const b = ring[(at + 1) % ring.length]
        if (b === undefined || !chosen.has(a) || !chosen.has(b) || a === b) return
        const key = segmentKey(a, b)
        if (seen.has(key)) return
        seen.add(key)
        out.push([a, b])
      })
  }
  return out
}

/**
 * Every territory but one, by the segments its rings hold — read once per selection, so asking a segment costs a
 * lookup rather than a walk of the whole map (the dev, 2026-11-05: Venice's 461 points selected took 1 133 ms to
 * read, every segment walking every ring of the map).
 * @param doc - the document
 * @param except - the territory left out — the target
 * @returns each segment's holders but `except`, by segment key
 */
function holdersBySegment(doc: YearDocument, except: string): Map<string, Set<string>> {
  const holders = new Map<string, Set<string>>()
  for (const claim of doc.claims) {
    if (claim.territory === except) continue
    for (const [position, ring] of claim.rings.entries()) {
      for (const [a, b] of ringSegments(ring, isRingOpen(claim, position))) {
        const key = segmentKey(a, b)
        const found = holders.get(key)
        if (found === undefined) holders.set(key, new Set([claim.territory]))
        else found.add(claim.territory)
      }
    }
  }
  return holders
}

/**
 * The segments a territory's own rings hold, by key.
 * @param doc - the document
 * @param territory - whose rings
 * @returns the keys of its segments
 */
function segmentsHeldBy(doc: YearDocument, territory: string): Set<string> {
  const keys = new Set<string>()
  for (const claim of doc.claims) {
    if (claim.territory !== territory) continue
    for (const [position, ring] of claim.rings.entries())
      for (const [a, b] of ringSegments(ring, isRingOpen(claim, position)))
        keys.add(segmentKey(a, b))
  }
  return keys
}

/**
 * The one neighbour every segment is shared with: each segment held by exactly one other territory, and the
 * same one throughout.
 * @param holders - for each segment, the other territories holding it
 * @returns that territory, or `null`
 */
function commonNeighbour(holders: readonly (readonly string[])[]): string | null {
  const first = holders[0]?.[0]
  if (first === undefined) return null
  return holders.every((others) => others.length === 1 && others[0] === first) ? first : null
}

// The one value every segment carries, or `null` when they differ or none carries one.
const alike = <T>(values: readonly T[]): T | null => {
  const set = new Set(values)
  const [single] = set
  return set.size === 1 ? (single ?? null) : null
}

/**
 * Read a selection for `{Line}`.
 * @param doc - the document
 * @param target - the territory the arrow acts on, or `null`
 * @param selected - the selected anchors
 * @returns what the panel shows — no segment when nothing is aimed at or fewer than two anchors touch
 */
export function readLineSelection(
  doc: YearDocument,
  target: string | null,
  selected: readonly number[]
): LineSelection {
  if (target === null)
    return {
      segments: [],
      neighbour: null,
      hand: null,
      mixed: false,
      color: null,
      weight: null,
      opacity: null,
      closeUpOnly: null,
    }
  const segments = selectedSegments(doc, target, selected)
  const holders = holdersBySegment(doc, target)
  const others = (segment: Segment): string[] => [
    ...(holders.get(segmentKey(segment[0], segment[1])) ?? []),
  ]
  // "The whole border" is the target's with one neighbour: a segment the target does not hold — a vassal's, on a
  // suzerain's extent — belongs to no border of the target's, and is dressed as a stretch only.
  const own = segmentsHeldBy(doc, target)
  const neighbour = segments.every((segment) => own.has(segmentKey(segment[0], segment[1])))
    ? commonNeighbour(segments.map(others))
    : null
  const cover = runCover(doc)
  const dressings = segments.map((segment) => doc.runs[coveringRun(cover, segment[0], segment[1])])
  const hands = new Set(dressings.map((run) => run?.hand ?? null))
  const [single] = hands
  const mixed = hands.size > 1
  return {
    segments,
    neighbour,
    hand: mixed ? null : (single ?? null),
    mixed,
    color: alike(dressings.map((run) => run?.color ?? null)),
    weight: alike(dressings.map((run) => run?.weight ?? null)),
    opacity: alike(dressings.map((run) => run?.opacity ?? null)),
    closeUpOnly: alike(dressings.map((run) => run?.closeUpOnly ?? null)),
  }
}
