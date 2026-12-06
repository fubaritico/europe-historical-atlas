/**
 * The pixels a wheel event scrolled, whatever unit the browser counts in — one reading for the atlas and the
 * Cartographer (ATLAS-649, the dev, 2026-12-06: « il faut aligner l'un avec l'autre, c'est le même problème »). Each
 * application keeps its own zoom per pixel; the unit is the same everywhere, so one notch of one mouse is the same
 * distance in both.
 */

/** `WheelEvent.DOM_DELTA_LINE` — the delta counts lines (Firefox, on Linux and Windows). */
const DELTA_LINE = 1
/** `WheelEvent.DOM_DELTA_PAGE` — the delta counts pages. */
const DELTA_PAGE = 2

/** Pixels a line of scroll is read as: three lines, a Firefox notch, are one 100-px notch of Chrome and Edge. */
export const WHEEL_LINE_PX = 100 / 3

/** Pixels a page of scroll is read as — eight notches. */
export const WHEEL_PAGE_PX = 800

/**
 * The pixels a wheel event scrolled.
 * @param deltaY - the event's `deltaY`: positive scrolls down
 * @param deltaMode - the event's `deltaMode`: 0 pixels, 1 lines, 2 pages; any other read as pixels, as the first
 * @returns the pixels, signed as `deltaY`
 */
export function wheelPixels(deltaY: number, deltaMode: number): number {
  if (deltaMode === DELTA_LINE) return deltaY * WHEEL_LINE_PX
  if (deltaMode === DELTA_PAGE) return deltaY * WHEEL_PAGE_PX
  return deltaY
}
