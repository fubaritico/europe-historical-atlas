/**
 * The pinch, on the map only (ATLAS-649, the dev, 2026-12-06: spreading two fingers zoomed the page, not the map; a
 * finger dragging the map must stay as it is). **Each gesture is told by its own event, never by the system**: two touch
 * pointers are the fingers' pinch; a ctrl-wheel is a trackpad's pinch (Chrome, Firefox, Edge — and a ctrl-wheel of a
 * mouse, read the same way); Safari's `gesture…` events are its trackpad's. One finger stays the drag of
 * `mapControlsInput.ts`. A gesture begun elsewhere — on the interface — is the page's, untouched.
 */

import { wheelPixels } from '@europe-historical-atlas/core/utils/wheelPixels'

import { interrupt } from './cameraFlight'
import { distanceForZoom, viewportHeight, viewportWidth, worldPerPixel } from './controlsState'
import { anchorShift, spreadOf, trackpadScale, zoomScaled } from './pinchZoom'

import type { ControlsState } from './controlsState'
import type { TouchPoint } from './pinchZoom'

/**
 * Safari's gesture event (`GestureEvent`, Safari only, not in TypeScript's library): the scale since the gesture began,
 * and where it is.
 */
interface SafariGesture extends UIEvent {
  /** The scale since `gesturestart`, 1 at its start. */
  readonly scale: number
  /** Where the gesture is, `clientX`. */
  readonly clientX: number
  /** The same, `clientY`. */
  readonly clientY: number
}

/**
 * Scale the view about a point of the screen, the ground under it staying under it.
 * @param state - the controls' state
 * @param scale - above 1 zooms in
 * @param clientX - the point, in CSS pixels of the page
 * @param clientY - the same
 */
function zoomAbout(state: ControlsState, scale: number, clientX: number, clientY: number): void {
  const { opts } = state
  const next = zoomScaled(opts, state.zoom, scale)
  const box = state.domElement.getBoundingClientRect()
  const shift = anchorShift(
    clientX - (box.left + viewportWidth(state) / 2),
    clientY - (box.top + viewportHeight(state) / 2),
    worldPerPixel(state, distanceForZoom(opts, state.zoom)),
    worldPerPixel(state, distanceForZoom(opts, next))
  )
  state.target.x += shift.x
  state.target.z += shift.z
  state.zoom = next
  // The fingers hold the zoom where it is: no glide after them.
  state.velZoom = 0
}

/**
 * The first two fingers on the map.
 * @param state - the controls' state
 * @returns them, or `null` while fewer are down
 */
function twoFingers(state: ControlsState): [TouchPoint, TouchPoint] | null {
  const [a, b] = state.touches.values()
  return a === undefined || b === undefined ? null : [a, b]
}

/** The pinch's listeners: the fingers', which tell the drag when they take over, and the trackpads'. */
export interface PinchListeners {
  /**
   * A press: a finger is counted; the second one starts the pinch.
   * @returns `true` when the pinch takes the press, the drag left alone
   */
  down: (e: PointerEvent) => boolean
  /**
   * A move: two fingers scale and carry the map.
   * @returns `true` when it was the pinch's
   */
  move: (e: PointerEvent) => boolean
  /**
   * A finger lifted: back to one finger, the drag goes on from it without a jump.
   * @returns `true` when a finger is still down, so the drag must not end
   */
  up: (e: PointerEvent) => boolean
  /** A ctrl-wheel: a trackpad's pinch. */
  ctrlWheel: (e: WheelEvent) => void
  /** Safari's pinch starts. */
  gesturestart: (e: Event) => void
  /** Safari's pinch moves. */
  gesturechange: (e: Event) => void
}

/**
 * The fingers' half of the listeners.
 * @param state - the controls' state
 * @returns `down`, `move` and `up`
 */
function createFingerListeners(state: ControlsState): Pick<PinchListeners, 'down' | 'move' | 'up'> {
  return {
    down: (e) => {
      if (e.pointerType !== 'touch') return false
      state.touches.set(e.pointerId, { x: e.clientX, y: e.clientY })
      const fingers = twoFingers(state)
      if (fingers === null) return false
      // The second finger: the drag stops, and the press can no longer end as a click.
      interrupt(state)
      state.dragging = false
      state.pointerTravel = Number.POSITIVE_INFINITY
      state.pinch = spreadOf(...fingers)
      return true
    },
    move: (e) => {
      if (!state.touches.has(e.pointerId)) return false
      state.touches.set(e.pointerId, { x: e.clientX, y: e.clientY })
      const fingers = twoFingers(state)
      if (fingers === null || state.pinch === null) return false
      const now = spreadOf(...fingers)
      // Carried by the point between the fingers, as a drag; then scaled about it.
      const ground = worldPerPixel(state, distanceForZoom(state.opts, state.zoom))
      state.target.x -= (now.x - state.pinch.x) * ground
      state.target.z -= (now.y - state.pinch.y) * ground
      // Two fingers on one point have no spread to scale by: carried only.
      if (state.pinch.distance > 0)
        zoomAbout(state, now.distance / state.pinch.distance, now.x, now.y)
      state.pinch = now
      return true
    },
    up: (e) => {
      if (!state.touches.delete(e.pointerId)) return false
      const wasPinch = state.pinch !== null
      // A third finger lifted: the two left pinch on, measured afresh so the next move does not jump (review QUAL-004).
      const fingers = twoFingers(state)
      state.pinch = wasPinch && fingers !== null ? spreadOf(...fingers) : null
      if (state.pinch !== null) return true
      const [left] = state.touches.values()
      if (left === undefined || !wasPinch) return false
      // One finger left after a pinch: it drags on from where it is, with no jump — if the map drags at all (QUAL-001).
      state.dragging = state.opts.enableDrag
      state.lastX = left.x
      state.lastY = left.y
      return true
    },
  }
}

/**
 * Build the pinch's listeners.
 * @param state - the controls' state
 * @returns the listeners
 */
export function createPinchListeners(state: ControlsState): PinchListeners {
  return {
    ...createFingerListeners(state),
    ctrlWheel: (e) => {
      // Taken from the page on the map only: the page's own zoom stays on ‹cmd +› and ‹cmd −›.
      e.preventDefault()
      interrupt(state)
      // In pixels whatever the unit: Firefox counts a mouse's ctrl-wheel in lines (review QUAL-005).
      zoomAbout(state, trackpadScale(wheelPixels(e.deltaY, e.deltaMode)), e.clientX, e.clientY)
    },
    gesturestart: (e) => {
      e.preventDefault()
      state.gestureScale = 1
    },
    gesturechange: (e) => {
      e.preventDefault()
      // Safari sends these for two fingers on a phone too: the pointers' pinch already reads them.
      if (state.touches.size > 0) return
      const gesture = e as SafariGesture
      if (!(gesture.scale > 0)) {
        // Never seen from Safari; said rather than read as a zoom to nothing.
        console.warn(`[atlas] a pinch gesture with a scale of ${String(gesture.scale)} was ignored`)
        return
      }
      interrupt(state)
      zoomAbout(state, gesture.scale / state.gestureScale, gesture.clientX, gesture.clientY)
      state.gestureScale = gesture.scale
    },
  }
}
