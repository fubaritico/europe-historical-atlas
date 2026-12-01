/**
 * What the reader's pointer tells the territory's banner (ATLAS-611): the point of the map under it, or that it has
 * left the map, or is dragging it. **At once** (the dev, 2026-12-01: *"it takes more than a second, it must be
 * immediate"*) — a rest of 150 ms was waited first, as a tooltip waits; the wait is kept as a setting, at nought. The
 * moves of one burst are still read once: each cancels the read the one before had asked for.
 *
 * Its own module, as the map's gestures are (`mapInteraction`): deciding when a pointer rests is a rule, and a rule in
 * the composition root is one no test can reach.
 */

import type { ClientRect } from '../picking/surfacePicker'
import type { UvPoint } from '@europe-historical-atlas/core/data/coastlineSource'

/** How long the pointer must rest before its point is read, in milliseconds: none (the dev, 2026-12-01). */
export const POINTER_REST_MS = 0

/** The clock the rest is timed by: the window's, or a test's. */
export interface RestClock {
  /**
   * Call a function after a delay.
   * @param run - the function
   * @param ms - the delay
   * @returns a handle to cancel it
   */
  set: (run: () => void, ms: number) => unknown
  /**
   * Cancel a call not yet made.
   * @param handle - its handle
   */
  clear: (handle: unknown) => void
}

/** What the pointer reads and tells. */
export interface TerritoryPointerDeps {
  /** The element pointer events are read from — the canvas. */
  readonly element: HTMLElement
  /**
   * The point of the map's grid under a place of the screen.
   * @param clientX - the place, from the viewport's left
   * @param clientY - from its top
   * @param rect - the element's rectangle
   * @returns the grid point, or `null` off the map
   */
  readonly pick: (clientX: number, clientY: number, rect: ClientRect) => UvPoint | null
  /**
   * Tell where the pointer rests, or that it does not.
   * @param point - the grid point, or `null`
   */
  readonly point: (point: UvPoint | null) => void
  /** How long the pointer must rest, in milliseconds; {@link POINTER_REST_MS} when left out. */
  readonly restMs?: number
  /** The clock; the window's when left out. */
  readonly clock?: RestClock
}

/** The window's clock. */
const WINDOW_CLOCK: RestClock = {
  set: (run, ms) => window.setTimeout(run, ms),
  clear: (handle) => {
    window.clearTimeout(handle as number)
  },
}

/**
 * Listen to the pointer over the map.
 * @param deps - the element, the picker, what to tell
 * @returns a function that stops listening
 */
export function attachTerritoryPointer(deps: TerritoryPointerDeps): () => void {
  const { element } = deps
  const clock = deps.clock ?? WINDOW_CLOCK
  const restMs = deps.restMs ?? POINTER_REST_MS
  let waiting: unknown = null

  /** Cancel the read waiting for the pointer to rest. */
  const cancel = (): void => {
    if (waiting !== null) clock.clear(waiting)
    waiting = null
  }

  const move = (event: PointerEvent): void => {
    cancel()
    // A button held is the map being dragged: no banner while it moves under the pointer.
    if (event.buttons !== 0) {
      deps.point(null)
      return
    }
    const { clientX, clientY } = event
    waiting = clock.set(() => {
      waiting = null
      deps.point(deps.pick(clientX, clientY, element.getBoundingClientRect()))
    }, restMs)
  }
  const leave = (): void => {
    cancel()
    deps.point(null)
  }

  element.addEventListener('pointermove', move)
  element.addEventListener('pointerleave', leave)
  return (): void => {
    cancel()
    element.removeEventListener('pointermove', move)
    element.removeEventListener('pointerleave', leave)
  }
}
