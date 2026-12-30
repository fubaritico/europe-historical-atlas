import { everyOutline, segmentCount } from '@europe-historical-atlas/core/data/outlines'
import { MIN_RING_ANCHORS } from '@europe-historical-atlas/core/data/yearDocument'
import { isWeldRefusal } from '@europe-historical-atlas/core/editor/anchorWeld'

import { nearestAmong } from '../../geometry/hitTest'
import { nearestStretch } from '../../geometry/stretchHit'
import { describeDrawingTarget } from '../../state/drawingTarget'
import { screenToLonLatOnBackdrop } from '../../viewport/projection'

import { TAG } from './consoleTag'

import type { BorderSnapContext } from './borderSnap'
import type { FrameSnapContext } from './frameSnap'
import type { WeldOffer } from './toolSession'
import type { Point } from '../../viewport/viewport'
import type { OutlineOf } from '@europe-historical-atlas/core/data/outlines'
import type { YearDocument } from '@europe-historical-atlas/core/data/yearDocument'
import type { WeldDone, WeldRefusal } from '@europe-historical-atlas/core/editor/anchorWeld'

/*
 * Welding with the white arrow (`H-37`, the dev, 2026-10-14): an anchor of the target dragged alone near
 * another territory's anchor snaps onto it, and released there the two become one; near another territory's
 * stretch it snaps onto the stretch, and released there the neighbour gains it. Either way the border is
 * shared from then on — never two outlines that only coincide.
 *
 * Pure over the gesture context: the controller asks what a drag would weld onto, and what a release does.
 */

/**
 * What the weld reads of the gesture context, and nothing more (ARCH-005): the frame snap's slice (the
 * store, the frame, the reach), plus the projected anchors and the result zone as the border snap declares
 * them. The gestures' context extends this one; nothing here imports it.
 */
export interface WeldContext
  extends FrameSnapContext, Pick<BorderSnapContext, 'anchorsOnScreen' | 'report' | 'words'> {}

/** The step kind a weld is recorded under. */
export const WELD_ANCHOR_KIND = 'weld-anchor'

/**
 * The rings of every territory but one.
 * @param document - the document to read
 * @param territoryId - the territory left out
 * @returns the other territories' rings
 */
function otherRings(document: YearDocument, territoryId: string): OutlineOf[] {
  return everyOutline(document.claims.filter((claim) => claim.territory !== territoryId))
}

/**
 * The stretches of a set of outlines, as pairs of anchors — the closing one included, except an open outline's.
 * @param outlines - the outlines
 * @returns each stretch once per outline
 */
function stretchesOf(outlines: readonly OutlineOf[]): [number, number][] {
  return outlines.flatMap(({ ring, open }) =>
    ring.flatMap((index, at): [number, number][] => {
      const next = ring[(at + 1) % ring.length]
      return next === undefined || at >= segmentCount(ring, open) ? [] : [[index, next]]
    })
  )
}

/**
 * A key for a stretch, the same either way round.
 * @param stretch - its two anchors
 * @param stretch.0 - one end's anchor index
 * @param stretch.1 - the other end's anchor index
 * @returns the key
 */
function stretchKey([a, b]: readonly [number, number]): string {
  return a < b ? `${String(a)}-${String(b)}` : `${String(b)}-${String(a)}`
}

/**
 * What an anchor of the target, dragged alone, would weld onto with the pointer here: another territory's
 * anchor within reach first — the border is already there — then a point of another territory's stretch.
 * Never the target's own: those are its points, not a neighbour's border.
 * @param context - the store, the frame and the projected anchors
 * @param index - the anchor dragged
 * @param at - the pointer, in screen pixels
 * @returns the offer, or `null` when the drag only moves
 */
export function weldOfferAt(
  context: WeldContext,
  index: number,
  at: readonly [number, number]
): WeldOffer | null {
  const { document, target, viewport } = context.store.getState()
  const aimed = describeDrawingTarget(document, target)
  if (aimed === null) return null
  const own = everyOutline(document.claims.filter((claim) => claim.territory === aimed.id))
  const held = new Set(own.flatMap((outline) => outline.ring))
  const others = otherRings(document, aimed.id)
  const anchors = [...new Set(others.flatMap((outline) => outline.ring))].filter(
    (i) => i !== index && !held.has(i)
  )
  const screen = context.anchorsOnScreen()
  const into = nearestAmong(screen, anchors, [at[0], at[1]], context.radius)
  const point = into === null ? undefined : document.anchors[into]
  if (into !== null && point !== undefined)
    return { kind: 'anchor', into, at: [point[0], point[1]] }
  // The target's own stretches are left out, shared ones included: dropping a point on its own border
  // is a move, not a weld. So is a stretch only rings already holding the anchor run over — a neighbour
  // sharing it already: no ring could take it, and the document would refuse what was offered (ARCH-002).
  const ownKeys = new Set(stretchesOf(own).map(stretchKey))
  const lacking = others.filter((outline) => !outline.ring.includes(index))
  const stretches = stretchesOf(lacking).filter(
    (s) => s[0] !== index && s[1] !== index && !ownKeys.has(stretchKey(s))
  )
  const hit = nearestStretch(screen, stretches, [at[0], at[1]], context.radius)
  if (hit === null) return null
  const lonLat = screenToLonLatOnBackdrop(hit.at, context.frame, viewport)
  return lonLat === null ? null : { kind: 'stretch', a: hit.a, b: hit.b, at: lonLat }
}

/**
 * The names of territories, verbatim — their ids when the registry lacks them.
 * @param document - the document to read
 * @param ids - the territories
 * @returns the names, joined
 */
function names(document: YearDocument, ids: readonly string[]): string {
  return ids.map((id) => document.territories.find((p) => p.id === id)?.name ?? id).join(', ')
}

/**
 * Release a dragged anchor onto what it was offered: weld it, as one step, and say onto whose outline —
 * or say why not, and leave the document as it was.
 * @param context - the store and the result zone
 * @param index - the anchor dragged
 * @param offer - what it would weld onto
 * @returns `true` when the document was welded
 */
export function releaseWeld(context: WeldContext, index: number, offer: WeldOffer): boolean {
  const state = context.store.getState()
  const { t } = context.words
  const step = { kind: WELD_ANCHOR_KIND, label: t('stepWeldAnchor') }
  const result: WeldDone | WeldRefusal | null =
    offer.kind === 'anchor'
      ? state.weldAnchor(index, offer.into, step)
      : state.threadAnchor(index, offer.a, offer.b, offer.at, step)
  if (result === null) {
    // The offer is built to match what the document takes, so this is a defect — said loudly, and on
    // screen too, since the drag showed a snap the release does not keep.
    console.error(`${TAG} the document refused to weld anchor ${String(index)} the tool offered.`)
    context.report(t('notWelded', { why: 'nothing', min: MIN_RING_ANCHORS }))
    return false
  }
  if (isWeldRefusal(result)) {
    console.warn(`${TAG} anchor ${String(index)} not welded: ${result.refused}.`)
    context.report(t('notWelded', { why: result.refused, min: MIN_RING_ANCHORS }))
    return false
  }
  const document = context.store.getState().document
  const aimed = describeDrawingTarget(document, state.target)
  const others = result.territories.filter((territory) => territory !== aimed?.id)
  // Held by no other territory's claim — a deliberate gap's ring alone: no name to give (ARCH-004).
  context.report(
    t('welded', {
      whose: others.length > 0 ? 'named' : 'none',
      onto: offer.kind,
      names: names(document, others),
    })
  )
  return true
}

/**
 * Where the dragged anchor shows while a weld is on offer — the point it will land on, on screen.
 * @param offer - the weld on offer
 * @param toScreen - degrees to screen pixels
 * @returns the point, or `null` with no offer
 */
export function weldTargetOnScreen(
  offer: WeldOffer | null,
  toScreen: (lonLat: readonly [number, number]) => Point
): Point | null {
  return offer === null ? null : toScreen(offer.at)
}
