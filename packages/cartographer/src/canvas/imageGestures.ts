import {
  angleBetween,
  centreOf,
  cornerAt,
  cornerMoved,
  edgeAt,
  movedCorners,
  proportionalCorners,
  rotatedCorners,
  stretchedCorners,
} from '@europe-historical-atlas/core/editor/imageTransform'
import { imageIdAt } from '@europe-historical-atlas/core/editor/referenceImage'

import { screenToBackdrop } from '../viewport/viewport'

import { HANDLE_HIT_RADIUS, PAN_KEYS, ZOOM_IN_KEYS, ZOOM_OUT_KEYS, historyKey } from './navigation'
import { imageCursorCss } from './paint/cursors'

import type { ImageDrag, ImageDragKind } from './imageDrag'
import type { LiveCanvas } from './liveCanvas'
import type { ImageCorners, ImagePoint } from '@europe-historical-atlas/core/editor/imageGeometry'
import type { ReferenceImage } from '@europe-historical-atlas/core/editor/referenceImage'

/**
 * What the canvas does while the reference images are edited (CARTO-697): the press selects the image under it — the
 * one laid over the others — and nothing is drawn, whatever the tool. A press on no image selects none and goes on as
 * the hand's drag does (a pan), the tool being the hand; with another tool in hand it does nothing. The keys and the
 * double-click that would change the drawing are taken too (review of 2026-12-11): the drawing is hidden, and an edit
 * made out of sight is one the author cannot see.
 */

/**
 * Whether a key still does what it did while the images are edited: the hand (‹space›), the preview of the other side
 * (‹alt›), the pan and the zoom, and the history — the images are in it.
 * @param event - the key event
 * @returns `true` when the key goes on to the canvas
 */
function imageModeKeeps(event: KeyboardEvent): boolean {
  const { key } = event
  if (key === ' ' || key === 'Alt') return true
  if (historyKey(event) !== null) return true
  if (event.metaKey || event.ctrlKey) return false
  return key in PAN_KEYS || ZOOM_IN_KEYS.has(key) || ZOOM_OUT_KEYS.has(key)
}

/**
 * Take a key the images' mode does not keep, said once per press in the console.
 * @param event - the key event
 * @returns `true` when the key was taken
 */
function takesKey(event: Event): boolean {
  if (!(event instanceof KeyboardEvent) || imageModeKeeps(event)) return false
  if (!event.repeat) {
    console.warn(`[Cartographer] the key "${event.key}" is not heard while the images are edited.`)
  }
  return true
}

/** How far outside a corner a press still turns the image, as a multiple of the handle's own reach. */
const TURN_RING = 3

/**
 * The handle of the selected image under the press: a corner — to scale it, or with ‹alt› to reshape it — or the middle of
 * a side, to stretch it.
 * @param selected - the image selected, or `undefined` when none is
 * @param at - the press, in backdrop pixels
 * @param reach - how far from a handle still counts, in backdrop pixels
 * @param alt - whether ‹alt› was held
 * @returns what the drag does and the handle held, or `null`
 */
function handleHit(
  selected: ReferenceImage | undefined,
  at: ImagePoint,
  reach: number,
  alt: boolean
): { kind: ImageDragKind; handle: number } | null {
  if (selected === undefined) return null
  const corner = cornerAt(selected.corners, at, reach)
  if (corner !== null) return { kind: alt ? 'reshape' : 'scale', handle: corner }
  const edge = edgeAt(selected.corners, at, reach)
  return edge === null ? null : { kind: 'stretch', handle: edge }
}

/**
 * What the press grabs: a handle of the selected image, else the image under the press, carried whole, else the ring just
 * outside a corner of the selected image, which turns it.
 * @param it - the attachment
 * @param at - the press, in backdrop pixels
 * @param alt - whether ‹alt› was held
 * @returns the image, what the drag does and the handle held; `null` when the press is on none
 */
function grabbed(
  it: LiveCanvas,
  at: ImagePoint,
  alt: boolean
): { image: ReferenceImage; kind: ImageDragKind; handle: number | null } | null {
  const { images, selectedImageId, viewport } = it.deps.store.getState()
  // The hidden original of a merge is not under the hand, selected or not: nothing of it is painted. Nor is a locked
  // image: a click goes through it (CARTO-708).
  const selected = images.find(
    (image) => image.id === selectedImageId && image.hidden !== true && image.locked !== true
  )
  const reach = (HANDLE_HIT_RADIUS * it.ratio) / viewport.scale
  const onHandle = handleHit(selected, at, reach, alt)
  if (selected !== undefined && onHandle !== null) return { image: selected, ...onHandle }
  const under = images.find((held) => held.id === imageIdAt(images, at))
  if (under !== undefined) return { image: under, kind: 'move', handle: null }
  const ring = selected === undefined ? null : cornerAt(selected.corners, at, reach * TURN_RING)
  return selected !== undefined && ring !== null
    ? { image: selected, kind: 'rotate', handle: ring }
    : null
}

/**
 * Whether the images' mode takes a press: it selects the image under it and begins to drag it — or its corner — and
 * takes it unless it is the hand's to pan.
 * @param it - the attachment
 * @param event - the press
 * @returns `true` when the press was taken
 */
function takesPress(it: LiveCanvas, event: Event): boolean {
  const state = it.deps.store.getState()
  // A release lost outside the canvas must not stand for the next press's, nor a drag for the next one's.
  it.swallowedPress = false
  it.imageDrag = null
  if (!state.imageMode || !(event instanceof MouseEvent)) return false
  const at = screenToBackdrop(state.viewport, [event.offsetX * it.ratio, event.offsetY * it.ratio])
  const hit = grabbed(it, at, event.altKey)
  state.selectImage(hit === null ? null : hit.image.id)
  if (hit !== null) {
    it.imageDrag = {
      id: hit.image.id,
      name: hit.image.name,
      kind: hit.kind,
      handle: hit.handle,
      from: at,
      start: hit.image.corners,
      moved: false,
      refused: false,
    }
    // Held by the page from here, so a release outside the canvas still arrives.
    if ('pointerId' in event) it.node.setPointerCapture(event.pointerId as number)
  }
  it.swallowedPress = hit !== null || (state.tool !== 'navigate' && !it.spaceHeld)
  return it.swallowedPress
}

/**
 * The corners a drag gives the image with the pointer where it is now.
 * @param drag - the drag held
 * @param at - the pointer, in backdrop pixels
 * @returns the four corners, or `null` when a free reshape would pass a corner over the others
 */
function draggedCorners(drag: ImageDrag, at: ImagePoint): ImageCorners | null {
  const handle = drag.handle ?? 0
  if (drag.kind === 'scale') return proportionalCorners(drag.start, handle, at)
  if (drag.kind === 'stretch') return stretchedCorners(drag.start, handle, at)
  if (drag.kind === 'reshape') return cornerMoved(drag.start, handle, at)
  if (drag.kind === 'rotate') {
    const centre = centreOf(drag.start)
    return rotatedCorners(drag.start, centre, angleBetween(centre, drag.from, at))
  }
  return movedCorners(drag.start, at[0] - drag.from[0], at[1] - drag.from[1])
}

/**
 * Set the cursor over the images, so the author reads what a press here would do: while a drag is held, the cursor of its
 * kind; else what the press would grab. Outside the images' mode it leaves the canvas's own cursors alone.
 * @param it - the attachment
 * @param event - the pointer's move
 */
function showsImageCursor(it: LiveCanvas, event: Event): void {
  const state = it.deps.store.getState()
  if (!state.imageMode || !(event instanceof MouseEvent)) {
    it.imageCursor = null
    return
  }
  const at = screenToBackdrop(state.viewport, [event.offsetX * it.ratio, event.offsetY * it.ratio])
  const drag = it.imageDrag
  const held = drag === null ? undefined : state.images.find((image) => image.id === drag.id)
  const grab =
    drag !== null && held !== undefined
      ? { image: held, kind: drag.kind, handle: drag.handle }
      : grabbed(it, at, event.altKey)
  it.imageCursor = grab === null ? null : imageCursorCss(grab.kind, grab.handle, grab.image.corners)
}

/**
 * Carry the image, or its corner, to where the pointer is now — shown at once, recorded at the release. A corner that
 * would pass the others is not followed, said once.
 * @param it - the attachment
 * @param event - the move
 * @returns `true` when a drag is held, whether or not the image followed
 */
function dragsImage(it: LiveCanvas, event: Event): boolean {
  const drag = it.imageDrag
  if (drag === null || !(event instanceof MouseEvent)) return drag !== null
  const state = it.deps.store.getState()
  const at = screenToBackdrop(state.viewport, [event.offsetX * it.ratio, event.offsetY * it.ratio])
  const next = draggedCorners(drag, at)
  if (next === null) {
    if (!drag.refused) {
      drag.refused = true
      console.warn('[Cartographer] a corner of an image cannot go past the others.')
    }
    return true
  }
  drag.moved = state.previewImageCorners(drag.id, next) || drag.moved
  return true
}

/** How the history names each drag. */
const STEP = {
  move: 'stepImageMove',
  scale: 'stepImageScale',
  stretch: 'stepImageStretch',
  reshape: 'stepImageCorner',
  rotate: 'stepImageRotate',
} as const

/**
 * End a drag. At the release the step is recorded, one for the whole gesture, none for a click; when the browser cancels
 * the press, the image goes back to where it was and nothing is recorded.
 * @param it - the attachment
 * @param cancelled - whether the press was cancelled rather than released
 */
function endsDrag(it: LiveCanvas, cancelled: boolean): void {
  const drag = it.imageDrag
  it.imageDrag = null
  if (!drag?.moved) return
  const state = it.deps.store.getState()
  if (cancelled) {
    state.previewImageCorners(drag.id, drag.start)
    return
  }
  const words = it.deps.words().t
  state.commit({ kind: `image-${drag.kind}`, label: words(STEP[drag.kind], { name: drag.name }) })
}

/**
 * Whether the images' mode takes this event, instead of the tools.
 * @param it - the attachment
 * @param type - the event's type
 * @param event - the event
 * @returns `true` when the event was taken and the tools must not see it
 */
export function imageModeTakes(it: LiveCanvas, type: string, event: Event): boolean {
  if (type === 'pointerup' || type === 'pointercancel') {
    endsDrag(it, type === 'pointercancel')
    const was = it.swallowedPress
    it.swallowedPress = false
    return was
  }
  if (type === 'pointerdown') return takesPress(it, event)
  if (type === 'pointermove') {
    showsImageCursor(it, event)
    return dragsImage(it, event)
  }
  const { imageMode } = it.deps.store.getState()
  if (type === 'keydown') return imageMode && takesKey(event)
  return type === 'dblclick' && imageMode
}
