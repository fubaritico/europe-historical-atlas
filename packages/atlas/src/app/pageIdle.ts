/**
 * The page's idle moments, one way for the whole atlas: the browser's `requestIdleCallback` where it has it, a short
 * timeout where it has not (Safari) — the page's idle time then unknown. Shared by the waits of the preparation
 * (`quietTime`) and the banner's warm-up (`scene/banner/warmUp`): the branch is written once, the timeout chosen by
 * each caller (50 ms for the waits, none for the warm-up — as each had before).
 */

/** The slice of `window` the idle moments read. */
export interface IdleWindow {
  /**
   * Run a handler after a delay.
   * @param handler - what to run
   * @param ms - the delay
   * @returns its id
   */
  setTimeout: (handler: () => void, ms: number) => number
  /** Absent in some browsers (Safari): the timeout stands in for it. */
  requestIdleCallback?: (callback: () => void) => number
}

/** Run something when the page has time. */
export type Idle = (run: () => void) => void

/**
 * The page's idle moments over a window.
 * @param win - the window
 * @param fallbackMs - the timeout that stands in where the browser has no idle callback
 * @returns the scheduler
 */
export function pageIdle(win: IdleWindow, fallbackMs: number): Idle {
  return (run) => {
    if (win.requestIdleCallback) win.requestIdleCallback(run)
    else win.setTimeout(run, fallbackMs)
  }
}
