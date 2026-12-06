/**
 * How much a turn of the wheel zooms (ATLAS-649, the dev, 2026-12-06: on a PC, Windows or Linux, a notch hardly zooms;
 * on a Mac the wheel is far more sensitive). **The zoom follows the distance scrolled, not the number of events**: a
 * Mac's smooth scrolling and its trackpad send dozens of small events for one gesture, a PC's wheel one large event a
 * notch — each event zoomed the same step before, so the PC's notch was a hundredth of the zoom's run while a Mac
 * gesture was half of it.
 *
 * The figures, mine, to tune on his screens: a notch of 100 px (Chrome and Edge on Windows; three lines of Firefox) is
 * a tenth of the run, so ten notches go from the whole sheet to the closest view; one event never zooms more than that.
 */

/** `WheelEvent.DOM_DELTA_LINE` — the delta counts lines (Firefox, on Linux and Windows). */
const DELTA_LINE = 1
/** `WheelEvent.DOM_DELTA_PAGE` — the delta counts pages. */
const DELTA_PAGE = 2

/** Pixels a line of scroll is read as: three lines, a Firefox notch, are one 100-px notch of Chrome. */
export const WHEEL_LINE_PX = 100 / 3

/** Pixels a page of scroll is read as — more than any event may zoom, so a page is the cap. */
export const WHEEL_PAGE_PX = 800

/** The zoom's run per pixel scrolled: a 100-px notch zooms a tenth of the way from the whole sheet to the closest. */
export const WHEEL_ZOOM_PER_PX = 0.001

/** The most one event may zoom, a notch's worth: a wheel spun hard, or a page, never jumps further at once. */
export const WHEEL_ZOOM_MAX_STEP = 0.1

/**
 * The pixels a wheel event scrolled, whatever unit the browser counts in.
 * @param deltaY - the event's `deltaY`: positive scrolls down, that is zooms out
 * @param deltaMode - the event's `deltaMode`: pixels, lines or pages
 * @returns the pixels, signed as `deltaY`
 */
export function wheelPixels(deltaY: number, deltaMode: number): number {
  if (deltaMode === DELTA_LINE) return deltaY * WHEEL_LINE_PX
  if (deltaMode === DELTA_PAGE) return deltaY * WHEEL_PAGE_PX
  return deltaY
}

/**
 * The zoom one wheel event asks for, on the zoom's run from `0` (the whole sheet) to `1` (the closest).
 * @param deltaY - the event's `deltaY`: positive scrolls down, that is zooms out
 * @param deltaMode - the event's `deltaMode`
 * @returns the change of zoom — positive zooms in — never more than {@link WHEEL_ZOOM_MAX_STEP} either way
 */
export function wheelZoomStep(deltaY: number, deltaMode: number): number {
  const step = -wheelPixels(deltaY, deltaMode) * WHEEL_ZOOM_PER_PX
  return Math.max(-WHEEL_ZOOM_MAX_STEP, Math.min(WHEEL_ZOOM_MAX_STEP, step))
}
