import { imageIdAt } from '@europe-historical-atlas/core/editor/referenceImage'

import { screenToBackdrop } from '../viewport/viewport'

import { PAN_KEYS, ZOOM_IN_KEYS, ZOOM_OUT_KEYS, historyKey } from './navigation'

import type { LiveCanvas } from './liveCanvas'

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
 * Whether the images' mode takes a press: it selects the image under it, and takes it unless it is the hand's to pan.
 * @param it - the attachment
 * @param event - the press
 * @returns `true` when the press was taken
 */
function takesPress(it: LiveCanvas, event: Event): boolean {
  const state = it.deps.store.getState()
  // A release lost outside the canvas must not stand for the next press's.
  it.swallowedPress = false
  if (!state.imageMode || !(event instanceof MouseEvent)) return false
  const at = screenToBackdrop(state.viewport, [event.offsetX * it.ratio, event.offsetY * it.ratio])
  const id = imageIdAt(state.images, at)
  state.selectImage(id)
  it.swallowedPress = id !== null || (state.tool !== 'navigate' && !it.spaceHeld)
  return it.swallowedPress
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
    const was = it.swallowedPress
    it.swallowedPress = false
    return was
  }
  if (type === 'pointerdown') return takesPress(it, event)
  const { imageMode } = it.deps.store.getState()
  if (type === 'keydown') return imageMode && takesKey(event)
  return type === 'dblclick' && imageMode
}
