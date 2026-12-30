import { centreOf, edgeMiddle } from '@europe-historical-atlas/core/editor/imageTransform'

import arrowHandleUrl from '../../cursors/arrow-handle.svg'
import arrowUrl from '../../cursors/arrow.svg'
import crossAddUrl from '../../cursors/cross-add.svg'
import crossCloseUrl from '../../cursors/cross-close.svg'
import crossSnapUrl from '../../cursors/cross-snap.svg'
import crossUrl from '../../cursors/cross.svg'
import handClosedUrl from '../../cursors/hand-closed.svg'
import handOpenUrl from '../../cursors/hand-open.svg'
import rotateUrl from '../../cursors/rotate.svg'
import { isPenTool } from '../../state/toolSlice'

import type { EditorTool } from '../../state/toolSlice'
import type { ImageDragKind } from '../imageDrag'
import type { ImageCorners } from '@europe-historical-atlas/core/editor/imageGeometry'

/**
 * Which cursor the canvas shows, and the CSS that says so.
 *
 * **These are the canvas's cursors and nowhere else's.** Over the chrome — `{Territories}`, a form, a
 * button — the pointer is whatever the platform gives, and that is load-bearing rather than tidy: the
 * gesture that gives the Pen a subject is a **click in `{Territories}`**, so the pointer has to look
 * clickable exactly where the canvas refuses it. Verified in Illustrator by the dev on 2026-10-08 — the
 * selected tool's cursor appears only over the work area.
 *
 * It costs no code: `cursor` is a property of an **element**, so set on the canvas node it applies over
 * the canvas and the browser restores the surrounding pointer by itself. There is no "the pointer left"
 * handler to write, and therefore none to forget.
 *
 * **The images are inlined.** Each SVG is 400–700 bytes once the design tool's C2PA manifest is
 * stripped, which is under Vite's inlining threshold, so the bundler turns them into `data:` URIs: no
 * request, and no 404 that the CSS fallback would silently answer with a plain crosshair.
 */

/**
 * The cursors this rung can reach. One of the kit's ten waits for the gesture that calls for it — the
 * marquee.
 */
export type CursorName =
  | 'hand-open'
  | 'hand-closed'
  | 'cross'
  | 'cross-close'
  | 'cross-add'
  | 'cross-snap'
  | 'arrow'
  | 'arrow-handle'

/** What the canvas may be doing, as far as the pointer is concerned. */
export interface CursorState {
  /** The tool in hand. */
  tool: EditorTool
  /** Whether the aimed-at territory resolves against the document. */
  hasTarget: boolean
  /**
   * Whether the view is too far out for the drawing tools to act (`H-34`, `viewport/toolReach.ts`): the snap
   * would reach farther than the threshold on the ground.
   */
  tooFar: boolean
  /** Whether the view is being dragged right now — a pan, not a tool's drag. */
  panning: boolean
  /** Whether ‹space› is held, which borrows the hand under any tool. */
  spaceHeld: boolean
  /** Whether a Pen click would close the outline — the pointer is on its first anchor. */
  closing: boolean
  /** Whether the white arrow is over one of the target's handles. */
  overHandle: boolean
  /** Whether the Pen, following a layer — the coast or a river — has it within reach. */
  snapping: boolean
  /**
   * Whether a Pen click here inserts a point on one of the target's stretches — no outline in progress,
   * as Illustrator's Pen does over a selected path. The white arrow never inserts (the dev, 2026-10-14).
   */
  overStretch: boolean
  /**
   * Whether the pointer is over a territory's fill — where the white arrow's click chooses it, with nobody
   * aimed at or from too far out.
   */
  overFill: boolean
}

/**
 * The hot spot of each image, in the 32-px units every file is drawn at.
 *
 * **Not doubled for the `-2x` variants**, which `CURSORS.md` states explicitly — and the cross's hot
 * spot being its centre is the one its own handoff calls out: a one-pixel offset puts every anchor in
 * the wrong place, and nobody sees it until someone measures it.
 */
const HOT_SPOT: Record<CursorName, readonly [number, number]> = {
  'hand-open': [16, 16],
  'hand-closed': [16, 16],
  cross: [16, 16],
  'cross-close': [16, 16],
  'cross-add': [16, 16],
  'cross-snap': [16, 16],
  arrow: [6, 4],
  'arrow-handle': [6, 4],
}

/** What the browser uses if the image cannot be had. Taken from the handoff's own table. */
const FALLBACK: Record<CursorName, string> = {
  'hand-open': 'grab',
  'hand-closed': 'grabbing',
  cross: 'crosshair',
  'cross-close': 'crosshair',
  'cross-add': 'crosshair',
  'cross-snap': 'crosshair',
  arrow: 'default',
  'arrow-handle': 'default',
}

/** The inlined image of each cursor. */
const IMAGE: Record<CursorName, string> = {
  'hand-open': handOpenUrl,
  'hand-closed': handClosedUrl,
  cross: crossUrl,
  'cross-close': crossCloseUrl,
  'cross-add': crossAddUrl,
  'cross-snap': crossSnapUrl,
  arrow: arrowUrl,
  'arrow-handle': arrowHandleUrl,
}

/** What the pointer shows when a tool has no territory to act on — a CSS keyword, not an image of ours. */
export const REFUSED = 'not-allowed'

/**
 * Decide which cursor the canvas should be showing.
 *
 * **The precedence is the handoff's**, confirmed by the dev: ‹space› held, then the drag, then the
 * tool's own default. The refusal sits between them, because it is about the tool rather than about the
 * gesture — a Pen with no subject refuses wherever the pointer is.
 *
 * **Only a pan shows the closed hand.** Until step 4d-2 (d) every drag panned, whatever the tool; now a
 * drag under the white arrow moves an anchor, and the arrow stays the arrow while it does.
 * @param state - the tool, the target, and the two gestures that override them
 * @returns the cursor's name, or the CSS keyword that refuses
 */
export function cursorFor(state: CursorState): CursorName | typeof REFUSED {
  if (state.panning) return 'hand-closed'
  if (state.spaceHeld) return 'hand-open'
  if (state.tool === 'navigate') return 'hand-open'
  // ⟨draw⟩ and ⟨edit⟩ both need a subject: drawing with nobody selected would put anchors nowhere, and
  // selecting points with nobody selected is selecting *whose* points? (the dev, 2026-10-08). And both
  // need a close enough view (H-34, the dev's call of 2026-10-12). One refusal for the two, because it is
  // one message — not here, not like this — and in both cases the arrow keeps the one thing that is not
  // about points: a click in a fill chooses its territory.
  if (!state.hasTarget || state.tooFar)
    return state.tool === 'edit' && state.overFill ? 'arrow' : REFUSED
  return isPenTool(state.tool) ? drawCursor(state) : arrowCursor(state)
}

/**
 * The white arrow's cursor, with a subject and close enough: the handle mark over one of the target's
 * anchors, the plain arrow elsewhere — it selects, it never adds a point (the dev, 2026-10-14).
 * @param state - the arrow's offer
 * @returns the cursor
 */
function arrowCursor(state: CursorState): CursorName {
  return state.overHandle ? 'arrow-handle' : 'arrow'
}

/**
 * The Pen's cursor: the closing mark, then the plus over the target's stretch, then the snap mark over
 * a snap layer, then the plain cross. **No mark over a neighbour's anchor**: the click still joins it,
 * so the border stays shared, but the dev found the mark useless and it was removed (2026-10-11).
 * @param state - the Pen's two offers
 * @returns the cursor
 */
function drawCursor(state: CursorState): CursorName {
  if (state.closing) return 'cross-close'
  if (state.overStretch) return 'cross-add'
  return state.snapping ? 'cross-snap' : 'cross'
}

/**
 * The whole value of the `cursor` property, image and fallback together.
 *
 * The comma matters: what follows it is what the browser uses if the image cannot be loaded, so the
 * canvas degrades to a crosshair rather than to an arrow that says nothing.
 * @param name - the cursor to show, or the refusal keyword
 * @returns the CSS value to assign
 */
export function cursorCss(name: CursorName | typeof REFUSED): string {
  if (name === REFUSED) return REFUSED
  const [x, y] = HOT_SPOT[name]
  return `url("${IMAGE[name]}") ${String(x)} ${String(y)}, ${FALLBACK[name]}`
}

/**
 * Where a handle sits: a corner, or the middle of an edge for a stretch.
 * @param kind - what the handle does
 * @param corners - the four corners
 * @param handle - the corner or the edge, 0 to 3
 * @returns the point, or `undefined` for a handle that is not one of the four
 */
function handlePoint(
  kind: ImageDragKind,
  corners: ImageCorners,
  handle: number
): readonly [number, number] | undefined {
  if (handle < 0 || handle > 3) return undefined
  return kind === 'stretch' ? edgeMiddle(corners, handle) : corners[handle]
}

/**
 * The cursor over a reference image while the images are edited (EHA-699): what the pointer is about to do. A corner shows
 * the resize arrow **along the diagonal it lies on** — it follows the image when it is turned — and a free reshape (with
 * ‹alt›) the cross; just outside a corner the turn; over the body the move.
 * @param kind - what a press here would do
 * @param handle - the handle held: a corner, or an edge for a stretch
 * @param corners - the image's four corners, in backdrop pixels
 * @returns the CSS value of the `cursor` property
 */
export function imageCursorCss(
  kind: ImageDragKind,
  handle: number | null,
  corners: ImageCorners
): string {
  if (kind === 'move') return 'move'
  if (kind === 'reshape') return 'crosshair'
  if (kind === 'rotate') return `url("${rotateUrl}") 16 16, grab`
  const point = handle === null ? undefined : handlePoint(kind, corners, handle)
  if (point === undefined)
    throw new Error('A resize of an image is held by one of its four corners or sides.')
  const [cx, cy] = centreOf(corners)
  const eighth = Math.round(Math.atan2(point[1] - cy, point[0] - cx) / (Math.PI / 4))
  switch (((eighth % 4) + 4) % 4) {
    case 0:
      return 'ew-resize'
    case 1:
      return 'nwse-resize'
    case 2:
      return 'ns-resize'
    default:
      return 'nesw-resize'
  }
}
