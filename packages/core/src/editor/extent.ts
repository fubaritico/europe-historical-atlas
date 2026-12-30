/**
 * A territory's **extent**: its own domain plus the extent of each of its vassals, recursively (the dev,
 * 2026-10-15). A suzerain need not hold a ring of its own — the Empire can be nothing but its duchies — and
 * it still has territory.
 *
 * Computed from the registry, never drawn: what is drawn is each territory's own domain. Overlap between them is
 * allowed while the author corrects by hand, so nothing here assumes the members are disjoint.
 */

import { chainBorderRuns } from '../data/borderGraph'
import { vassalsOf } from '../data/paintOrder'
import { MIN_RING_ANCHORS } from '../data/yearDocument'
import { indexRings, pointInIndexedRings } from '../geo/pointInRing'

import type { BorderEdge } from '../data/borderGraph'
import type { YearDocument } from '../data/yearDocument'

/**
 * The territories whose drawn domain makes up a territory's extent: itself, then its vassals at any depth.
 * @param doc - the document
 * @param id - whose extent
 * @returns the ids, the territory first
 */
export function extentMembers(doc: YearDocument, id: string): string[] {
  return [id, ...vassalsOf(doc.territories, id)]
}

/**
 * Every territory whose extent holds ground — a ring of its own, or one of a vassal at any depth. **The document read
 * once**: from each territory with a ring up its suzerains, rather than down the vassals of every one.
 * @param doc - the document
 * @returns their ids
 */
export function territoriesWithExtent(doc: YearDocument): ReadonlySet<string> {
  const suzerainOf = new Map(doc.territories.map((territory) => [territory.id, territory.suzerain]))
  const held = new Set<string>()
  for (const claim of doc.claims) {
    if (claim.rings.length === 0) continue
    // Stops at one already marked: its suzerains are too, and a loop of homage ends there.
    for (
      let at: string | null = claim.territory;
      at !== null && !held.has(at);
      at = suzerainOf.get(at) ?? null
    )
      held.add(at)
  }
  return held
}

/**
 * How far either side of a segment its two sides are asked, as a fraction of its length. Tiny on purpose:
 * the far-side step of the derivation (0.05°) once crossed a channel into an island; a step this short
 * cannot cross anything the segment does not border.
 */
const SIDE_STEP = 1e-3

/**
 * The outline of a territory's extent: every segment of a member's ring with the extent on **one side only**.
 *
 * A limit between two members — France against Aquitaine, Aquitaine against Normandy — has the extent on
 * both sides and drops out; so does a stretch of France's own ring still lying under Aquitaine while the
 * author corrects it. A coast, or the limit against Castile, has it on one side and stays. One test covers
 * all of them, shared anchors or not.
 * @param doc - the document
 * @param id - whose extent
 * @returns the outline as runs of anchor indices, each a chain of consecutive segments
 */
export function extentOutline(doc: YearDocument, id: string): number[][] {
  const members = new Set(extentMembers(doc, id))
  // Each member's rings indexed once for the whole outline (CARTO-240): a test then walks only the edges
  // of its latitude band — Norway's 16 235 vertices made every test walk them all, seconds per gesture.
  const memberIndexes = doc.claims
    .filter((claim) => members.has(claim.territory))
    .map((claim) =>
      indexRings(
        claim.rings.map((ring) =>
          ring
            .map((index) => doc.anchors[index])
            .filter((anchor): anchor is [number, number] => anchor !== undefined)
        )
      )
    )
  const inExtent = (point: [number, number]): boolean =>
    memberIndexes.some((index) => pointInIndexedRings(point, index))

  const kept = new Map<string, BorderEdge>()
  for (const claim of doc.claims) {
    if (!members.has(claim.territory)) continue
    for (const ring of claim.rings) {
      if (ring.length < MIN_RING_ANCHORS) continue
      ring.forEach((from, at) => {
        const to = ring[(at + 1) % ring.length]
        if (to === undefined || to === from) return
        const low = Math.min(from, to)
        const high = Math.max(from, to)
        const key = `${String(low)}:${String(high)}`
        if (kept.has(key) || !onOutline(doc.anchors[from], doc.anchors[to], inExtent)) return
        kept.set(key, { low, high, owners: [id] })
      })
    }
  }
  return chainBorderRuns(kept).map(({ run }) => run)
}

/**
 * Whether a segment has the extent on exactly one side.
 * @param a - one end, `[lon, lat]`
 * @param b - the other
 * @param inExtent - whether a point lies in the extent
 * @returns `true` when the segment bounds the extent
 */
function onOutline(
  a: [number, number] | undefined,
  b: [number, number] | undefined,
  inExtent: (point: [number, number]) => boolean
): boolean {
  if (a === undefined || b === undefined) return false
  const mid: [number, number] = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]
  const nx = -(b[1] - a[1]) * SIDE_STEP
  const ny = (b[0] - a[0]) * SIDE_STEP
  if (nx === 0 && ny === 0) return false
  return inExtent([mid[0] + nx, mid[1] + ny]) !== inExtent([mid[0] - nx, mid[1] - ny])
}
