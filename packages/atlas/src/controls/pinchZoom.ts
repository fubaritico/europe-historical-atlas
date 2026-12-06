/**
 * The arithmetic of a pinch (ATLAS-649, the dev, 2026-12-06: on a phone, spreading two fingers zoomed the page, not the
 * map): a spread of the fingers, or of a trackpad's pinch, scales the camera's distance; the point between the fingers
 * stays under them. Pure, so it is tested with literals; the listeners are in `mapControlsPinch.ts`.
 */

import { clamp } from '@europe-historical-atlas/core/utils/math'

/**
 * How many pixels of a trackpad's pinch, read as a ctrl-wheel's `deltaY`, scale the view by e — Chrome's and Firefox's
 * pinch, the usual reading (`Math.exp(-deltaY / 100)`).
 */
export const PINCH_WHEEL_PX = 100

/** The most one event may scale the view, either way: a ctrl-wheel from a notched wheel is a large `deltaY`. */
export const PINCH_MAX_SCALE = 2

/** The camera's run, its distance at each end — the slice of the controls' tuning a pinch reads. */
export interface ZoomRun {
  /** Camera-to-target distance at full zoom-in (`zoom = 1`). */
  readonly minDistance: number
  /** Camera-to-target distance at full zoom-out (`zoom = 0`). */
  readonly maxDistance: number
}

/** A touch on the screen, in CSS pixels of the page. */
export interface TouchPoint {
  /** Its `clientX`. */
  readonly x: number
  /** Its `clientY`. */
  readonly y: number
}

/** Two fingers: how far apart, and the point between them. */
export interface Spread {
  /** The distance between the fingers, in CSS pixels. */
  readonly distance: number
  /** The point between them, `clientX`. */
  readonly x: number
  /** The same, `clientY`. */
  readonly y: number
}

/**
 * Two fingers' spread.
 * @param a - the first finger
 * @param b - the second
 * @returns their distance and the point between them
 */
export function spreadOf(a: TouchPoint, b: TouchPoint): Spread {
  return { distance: Math.hypot(b.x - a.x, b.y - a.y), x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }
}

/**
 * The zoom whose camera stands at a distance — the inverse of `distanceForZoom`, clamped to the run.
 * @param opts - the tuning
 * @param distance - the camera-to-target distance
 * @returns the zoom in `[0, 1]`
 */
export function zoomForDistance(opts: ZoomRun, distance: number): number {
  return clamp((opts.maxDistance - distance) / (opts.maxDistance - opts.minDistance), 0, 1)
}

/**
 * The zoom after the view is scaled — the camera brought nearer by the scale.
 * @param opts - the tuning
 * @param zoom - the zoom now
 * @param scale - above 1 zooms in (fingers spread), below 1 out; at most {@link PINCH_MAX_SCALE} either way
 * @returns the zoom after
 */
export function zoomScaled(opts: ZoomRun, zoom: number, scale: number): number {
  const bounded = clamp(scale, 1 / PINCH_MAX_SCALE, PINCH_MAX_SCALE)
  const distance = opts.maxDistance + (opts.minDistance - opts.maxDistance) * zoom
  return zoomForDistance(opts, distance / bounded)
}

/**
 * The scale a trackpad's pinch asks for, read as a ctrl-wheel (Chrome, Firefox, Edge).
 * @param deltaY - the event's `deltaY`, in pixels (`wheelPixels`): negative spreads the fingers
 * @returns the scale, above 1 to zoom in
 */
export function trackpadScale(deltaY: number): number {
  return Math.exp(-deltaY / PINCH_WHEEL_PX)
}

/**
 * How far the target moves so the ground under a point of the screen stays under it while the view scales: the
 * ground's size of a pixel goes from `before` to `after`, so the point's offset from the screen's centre, in ground
 * units, shrinks or grows by the difference. Read on a flat map — the pitch that follows the zoom is not counted.
 * @param offsetX - the point's offset from the screen's centre, in CSS pixels, to the right
 * @param offsetY - the same, downward
 * @param before - the ground's size of a pixel before
 * @param after - the same after
 * @returns the target's move on X and Z
 */
export function anchorShift(
  offsetX: number,
  offsetY: number,
  before: number,
  after: number
): { x: number; z: number } {
  return { x: offsetX * (before - after), z: offsetY * (before - after) }
}
