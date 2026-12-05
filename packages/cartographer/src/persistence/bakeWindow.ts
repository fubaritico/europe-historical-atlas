import type { YearBakeStep } from '@europe-historical-atlas/core/pipeline/bakeProgress'

/**
 * The window « Générer la texture » opens (CARTO-648, the dev, 2026-12-05): while the map is generated, a window over a
 * veil says the step under way and nothing else can be done; « Annuler » stops it; the window goes by itself at the end.
 *
 * **Why a board outside React, as the relays** (`questionRelay.ts`): the generation is run by code built in the entry
 * module, before any component exists. It opens the window, moves it along and closes it; the dialogue reads `current`,
 * re-renders on `subscribe`, and calls `cancel`.
 */

/** What the window shows. */
export type BakeWindowState =
  /** The generation runs: the step under way, `null` while the command starts. */
  | { readonly phase: 'running'; readonly year: string; readonly step: YearBakeStep | null }
  /** It stopped on a fault: the step it was in (`null` before the first), and why, in the command's words. */
  | {
      readonly phase: 'failed'
      readonly year: string
      readonly step: YearBakeStep | null
      readonly reason: string
    }

/** The board. */
export interface BakeWindow {
  /** What the window shows, or `null` while it is closed — the same object until it changes. */
  current: () => BakeWindowState | null
  /**
   * Listen to the window changing.
   * @param listener - called on each change
   * @returns a function that stops listening
   */
  subscribe: (listener: () => void) => () => void
  /**
   * Open the window on a year's generation.
   * @param year - the map's year
   * @param stop - what stops the generation, called by « Annuler » while it runs
   */
  open: (year: string, stop: () => void) => void
  /**
   * Say the step that starts.
   * @param step - the step
   */
  step: (step: YearBakeStep) => void
  /**
   * Say the generation failed, the window kept open on it until « Annuler ».
   * @param reason - why, in the command's words
   */
  fail: (reason: string) => void
  /** Close the window: the generation is done. */
  close: () => void
  /** « Annuler »: the generation stopped if it runs, and the window closed. */
  cancel: () => void
}

/**
 * Build the board, its window closed.
 * @returns the board
 */
export function createBakeWindow(): BakeWindow {
  let state: BakeWindowState | null = null
  let stop: (() => void) | null = null
  const listeners = new Set<() => void>()
  const set = (next: BakeWindowState | null): void => {
    state = next
    for (const listener of listeners) listener()
  }
  return {
    current: () => state,
    subscribe: (listener) => {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
    open: (year, stopIt) => {
      stop = stopIt
      set({ phase: 'running', year, step: null })
    },
    step: (step) => {
      if (state?.phase === 'running') set({ ...state, step })
    },
    fail: (reason) => {
      stop = null
      if (state !== null) set({ phase: 'failed', year: state.year, step: state.step, reason })
    },
    close: () => {
      stop = null
      set(null)
    },
    cancel: () => {
      const stopIt = stop
      stop = null
      set(null)
      stopIt?.()
    },
  }
}
