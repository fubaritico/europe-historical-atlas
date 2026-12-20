/**
 * What the map listens to: the arrow and zoom keys, the wheel, and a press-drag-release — and the one rule that tells
 * a click from a drag; two fingers and a trackpad's pinch through `mapControlsPinch.ts` (ATLAS-649); and, on the window, the pointer leaving the page and the focus lost (ATLAS-326).
 */

import { isEditableFocused } from '../utils/editableFocus'

import { interrupt } from './cameraFlight'
import { distanceForZoom, worldPerPixel } from './controlsState'
import { zoomImpulse, zoomImpulseFor } from './mapControlsDrive'
import { createPinchListeners } from './mapControlsPinch'
import { wheelZoomStep } from './wheelZoom'

import type { ControlsState } from './controlsState'
import type { PinchListeners } from './mapControlsPinch'

/**
 * How far the pointer may travel during a press and still count as a click, in CSS pixels.
 *
 * A hand holding a mouse button down moves a pixel or two, so a map that called any movement a drag
 * would answer almost no clicks. Four is the usual tolerance across map libraries.
 */
const DRAG_CLICK_TOLERANCE_PX = 4

/**
 * The same tolerance for a finger, in CSS pixels (ATLAS-667, the dev, 2026-12-09: a double tap recentred the map as a
 * single tap did). A fingertip lands and lifts wider than a mouse moves, and at 4 px the second tap of a double tap read
 * as a drag — a suspect, not measured on his phone. Ten is a phone's usual « touch slop » (Android's is 8 dp), from
 * memory.
 */
const TOUCH_TOLERANCE_PX = 10

/** Keys that pan the map (arrow keys). Held keys accumulate a continuous pan. */
const PAN_KEYS = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'])

/** Keys that zoom in (keyboard equivalent of wheel-up). */
const ZOOM_IN_KEYS = new Set(['+', '=', 'PageUp'])
/** Keys that zoom out (keyboard equivalent of wheel-down). */
const ZOOM_OUT_KEYS = new Set(['-', '_', 'PageDown'])

/**
 * Whether a key is the browser's: held with ‹cmd›, ‹ctrl› or ‹alt› — the page's zoom on ‹cmd +›, Back on ‹alt ←› —
 * never the map's, and its default never prevented (review A11Y-001 of PR #8). ‹shift› is not one: ‹+› needs it.
 * @param ke - the key event
 * @returns whether the map leaves it alone
 */
function isBrowserKey(ke: KeyboardEvent): boolean {
  return ke.ctrlKey || ke.metaKey || ke.altKey
}

/**
 * The keyboard listeners: pan keys, and the keyboard equivalent of the wheel.
 * @param state - the controls' state
 * @returns the listeners, by event name
 */
function createKeyListeners(state: ControlsState): {
  keydown: (e: Event) => void
  keyup: (e: Event) => void
} {
  return {
    keydown: (e: Event): void => {
      const ke = e as KeyboardEvent
      if (isEditableFocused()) return // don't hijack keys while a form field (e.g. lil-gui) has focus
      if (isBrowserKey(ke)) return
      // Any navigation key cancels a running flight, so the reader gets the camera back.
      if (PAN_KEYS.has(ke.key) || ZOOM_IN_KEYS.has(ke.key) || ZOOM_OUT_KEYS.has(ke.key)) {
        interrupt(state)
      }
      // Pan keys are held until released; zoom keys add one impulse, like a wheel notch.
      if (PAN_KEYS.has(ke.key)) {
        state.pressed.add(ke.key)
        ke.preventDefault() // stop the page from scrolling on arrow keys
      } else if (ZOOM_IN_KEYS.has(ke.key)) {
        state.velZoom += zoomImpulse(state.opts, 1) // keyboard equivalent of wheel-up (WCAG 2.1.1)
        ke.preventDefault()
      } else if (ZOOM_OUT_KEYS.has(ke.key)) {
        state.velZoom += zoomImpulse(state.opts, -1)
        ke.preventDefault()
      }
    },
    keyup: (e: Event): void => {
      state.pressed.delete((e as KeyboardEvent).key)
    },
  }
}

/**
 * The wheel's listener: the zoom by the distance scrolled, or a trackpad's pinch.
 * @param state - the controls' state
 * @param pinch - the pinch's listeners, which take a ctrl-wheel
 * @returns the listener
 */
function createWheelListener(state: ControlsState, pinch: PinchListeners): (e: Event) => void {
  return (e: Event): void => {
    const we = e as WheelEvent
    // A trackpad's pinch arrives as a ctrl-wheel: the map's on the map (ATLAS-649, the dev, 2026-12-06). The page's
    // own zoom stays on ‹cmd +› and ‹cmd −› (WCAG 1.4.4), and anywhere off the map.
    if (we.ctrlKey) {
      pinch.ctrlWheel(we)
      return
    }
    interrupt(state)
    we.preventDefault() // stop the page from scrolling on wheel
    // Wheel up zooms in, by the distance scrolled — not one step an event (ATLAS-649)
    state.velZoom += zoomImpulseFor(state.opts, wheelZoomStep(we.deltaY, we.deltaMode))
  }
}

/**
 * The pointer listeners: grab-the-map dragging, a second finger handed to the pinch.
 * @param state - the controls' state
 * @param pinch - the pinch's listeners, which take a press, a move or a lift when it is theirs
 * @returns the listeners, by event name
 */
function createPointerListeners(
  state: ControlsState,
  pinch: PinchListeners
): {
  pointerdown: (e: Event) => void
  pointermove: (e: Event) => void
  pointerup: (e: Event) => void
} {
  return {
    pointerdown: (e: Event): void => {
      const pe = e as PointerEvent
      // A second finger is the pinch's (`mapControlsPinch`); the first drags, as the mouse does.
      if (pinch.down(pe)) return
      // Reset before the early return, so a press that cannot drag still reports itself as a click.
      state.pointerTravel = 0
      state.pointerDragged = false
      state.pointerTouch = pe.pointerType === 'touch'
      if (!state.opts.enableDrag || pe.button !== 0) return
      // A left press starts a drag: stop any flight and remember where the pointer was.
      interrupt(state)
      state.dragging = true
      state.lastX = pe.clientX
      state.lastY = pe.clientY
    },
    pointermove: (e: Event): void => {
      const pe = e as PointerEvent
      // Track the pointer even without a drag: edge scrolling reads it — over the map only. Over the interface (a
      // button near the window's edge) it is forgotten, so hovering a button never pans the map (Copilot, PR #8).
      const overMap = pe.target === state.domElement
      state.pointerX = overMap ? pe.clientX : Number.NaN
      state.pointerY = overMap ? pe.clientY : Number.NaN
      if (pinch.move(pe) || !state.dragging) return
      // Add up the pixel path walked during the press: it tells a drag from a click on release.
      state.pointerTravel += Math.hypot(pe.clientX - state.lastX, pe.clientY - state.lastY)
      // Grab-the-map: the ground follows the cursor, so the target moves opposite to the drag. The
      // amount moved is accumulated too, so a frame can turn it into release momentum.
      const ground = worldPerPixel(state, distanceForZoom(state.opts, state.zoom))
      const dx = -(pe.clientX - state.lastX) * ground
      const dz = -(pe.clientY - state.lastY) * ground
      state.target.x += dx
      state.target.z += dz
      state.dragMovedX += dx
      state.dragMovedZ += dz
      // The next move is measured from here.
      state.lastX = pe.clientX
      state.lastY = pe.clientY
    },
    pointerup: (e: Event): void => {
      // A finger lifted while another stays down: the drag goes on from it (`mapControlsPinch`).
      if (pinch.up(e as PointerEvent)) return
      // Settled before the `click` the browser is about to send, which is what lets the gestures ask.
      const tolerance = state.pointerTouch ? TOUCH_TOLERANCE_PX : DRAG_CLICK_TOLERANCE_PX
      state.pointerDragged = state.pointerTravel > tolerance
      state.dragging = false
    },
  }
}

/**
 * What the page loses track of when the reader goes elsewhere (ATLAS-326, the dev, 2026-11-01: _"if it is just a
 * mouseleave and a window blur, let's go"_): the pointer leaving the page by an edge — its last position, a few pixels
 * from the edge, would scroll the map on and on — and the window losing the focus, a held key's release then never heard.
 * @param state - the controls' state
 * @returns the listeners, by event name
 */
function createLeaveListeners(state: ControlsState): {
  pointerout: (e: Event) => void
  blur: () => void
} {
  return {
    pointerout: (e: Event): void => {
      // Out of the page altogether — not from one element to another: no element is entered.
      if ((e as PointerEvent).relatedTarget !== null) return
      // The position forgotten, as before the first move: edge scrolling reads none (`mapControlsDrive`).
      state.pointerX = Number.NaN
      state.pointerY = Number.NaN
    },
    blur: (): void => {
      // A key or a press held when the reader switched away: its release went to another window.
      state.pressed.clear()
      state.dragging = false
      // The fingers too: their lifts went elsewhere (ATLAS-649).
      state.touches.clear()
      state.pinch = null
      // The drag cut off, its last moves not yet turned into a glide: dropped, or the next drag would start with them.
      state.dragMovedX = 0
      state.dragMovedZ = 0
    },
  }
}

/**
 * Attach every input listener, and hand back the one call that removes them all.
 *
 * Paired here rather than spelled out twice: eight `addEventListener` calls answered by eight
 * `removeEventListener` calls, kept in step by hand, is a listener leak waiting for someone to add a
 * ninth — and the map binds keys on `window`, so a leaked one outlives the canvas.
 * @param state - the controls' state
 * @param keyTarget - where keyboard input is read from
 * @returns a call that detaches everything
 */
export function bindListeners(state: ControlsState, keyTarget: EventTarget): () => void {
  const keys = createKeyListeners(state)
  const pinch = createPinchListeners(state)
  const pointer = createPointerListeners(state, pinch)
  const wheel = createWheelListener(state, pinch)
  const leave = createLeaveListeners(state)
  const { domElement } = state
  // A finger on the map is the map's: the browser neither scrolls nor zooms the page for it (ATLAS-649). Off the
  // map — the interface — the page keeps its own gestures.
  const touchAction = domElement.style.touchAction
  domElement.style.touchAction = 'none'
  // Keys on the key target, wheel and press on the map; move and release on the window, so a
  // drag carries on when the pointer leaves the canvas; and the window's leave and blur, which forget.
  keyTarget.addEventListener('keydown', keys.keydown)
  keyTarget.addEventListener('keyup', keys.keyup)
  domElement.addEventListener('wheel', wheel, { passive: false })
  domElement.addEventListener('pointerdown', pointer.pointerdown)
  window.addEventListener('pointermove', pointer.pointermove)
  window.addEventListener('pointerup', pointer.pointerup)
  // A touch the browser takes back ends as a lift does, so no finger stays counted.
  window.addEventListener('pointercancel', pointer.pointerup)
  domElement.addEventListener('gesturestart', pinch.gesturestart)
  domElement.addEventListener('gesturechange', pinch.gesturechange)
  window.addEventListener('pointerout', leave.pointerout)
  window.addEventListener('blur', leave.blur)
  // The detach call mirrors each listener above, and forgets any key still held.
  return (): void => {
    keyTarget.removeEventListener('keydown', keys.keydown)
    keyTarget.removeEventListener('keyup', keys.keyup)
    domElement.removeEventListener('wheel', wheel)
    domElement.removeEventListener('pointerdown', pointer.pointerdown)
    window.removeEventListener('pointermove', pointer.pointermove)
    window.removeEventListener('pointerup', pointer.pointerup)
    window.removeEventListener('pointercancel', pointer.pointerup)
    domElement.removeEventListener('gesturestart', pinch.gesturestart)
    domElement.removeEventListener('gesturechange', pinch.gesturechange)
    window.removeEventListener('pointerout', leave.pointerout)
    window.removeEventListener('blur', leave.blur)
    domElement.style.touchAction = touchAction
    state.pressed.clear()
    state.touches.clear()
    state.pinch = null
  }
}
