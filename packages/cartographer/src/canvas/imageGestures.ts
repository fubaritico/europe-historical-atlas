import {
  cornerAt,
  cornerMoved,
  movedCorners,
} from '@europe-historical-atlas/core/editor/imageTransform'
import { imageIdAt } from '@europe-historical-atlas/core/editor/referenceImage'

import { screenToBackdrop } from '../viewport/viewport'

import { HANDLE_HIT_RADIUS, PAN_KEYS, ZOOM_IN_KEYS, ZOOM_OUT_KEYS, historyKey } from './navigation'

import type { LiveCanvas } from './liveCanvas'
import type { ImagePoint } from '@europe-historical-atlas/core/editor/imageGeometry'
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

/**
 * The image the press grabs — the selected image by one of its corners, else the one laid highest under the press — and
 * the corner, when it is a corner.
 * @param it - the attachment
 * @param at - the press, in backdrop pixels
 * @returns the image and its corner (`null` for the image carried whole), or `null` when the press is on none
 */
function grabbed(
  it: LiveCanvas,
  at: ImagePoint
): { image: ReferenceImage; corner: number | null } | null {
  const { images, selectedImageId, viewport } = it.deps.store.getState()
  const selected = images.find((image) => image.id === selectedImageId)
  if (selected !== undefined) {
    const corner = cornerAt(selected.corners, at, (HANDLE_HIT_RADIUS * it.ratio) / viewport.scale)
    if (corner !== null) return { image: selected, corner }
  }
  const id = imageIdAt(images, at)
  const image = images.find((held) => held.id === id)
  return image === undefined ? null : { image, corner: null }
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
  const hit = grabbed(it, at)
  state.selectImage(hit === null ? null : hit.image.id)
  if (hit !== null) {
    it.imageDrag = {
      id: hit.image.id,
      name: hit.image.name,
      corner: hit.corner,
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
  const next =
    drag.corner === null
      ? movedCorners(drag.start, at[0] - drag.from[0], at[1] - drag.from[1])
      : cornerMoved(drag.start, drag.corner, at)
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
  state.commit({
    kind: drag.corner === null ? 'image-move' : 'image-corner',
    label: words(drag.corner === null ? 'stepImageMove' : 'stepImageCorner', { name: drag.name }),
  })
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
  if (type === 'pointermove') return dragsImage(it, event)
  const { imageMode } = it.deps.store.getState()
  if (type === 'keydown') return imageMode && takesKey(event)
  return type === 'dblclick' && imageMode
}
