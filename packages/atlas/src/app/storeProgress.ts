import type { AtlasStore } from '@europe-historical-atlas/ui/state/atlasStore'

/**
 * What drives a progress bar: the map's drawing says each step and how far it is, and when it is over. The store's
 * (`storeProgress`) is the one in service; a test hands its own.
 */
export interface ProgressPort {
  /**
   * A map has started being made: the bar at zero, its first step said.
   * @param label - what the map is doing, in the reader's language
   * @returns nothing
   */
  begin: (label: string) => void
  /**
   * It moved on, optionally to another step.
   * @param fraction - progress in `[0, 1]`; values outside are clamped
   * @param label - the step now running, when it has changed
   * @returns nothing
   */
  report: (fraction: number, label?: string) => void
  /**
   * It is over — drawn, failed or overtaken. Safe to call when nothing is being made.
   * @returns nothing
   */
  end: () => void
}

/**
 * A fraction as a whole percentage the bar can show and announce.
 *
 * Its own function because it is the only part with a decision in it: progress arrives from several computes whose
 * slices are scaled, so an out-of-range or non-finite value is a normal event rather than a bug — and a bar that read
 * `NaN %` would say nothing at all.
 * @param fraction - progress, nominally in `[0, 1]`
 * @returns a whole percentage in `[0, 100]`
 */
export function progressPercent(fraction: number): number {
  const clamped = Math.min(1, Math.max(0, Number.isFinite(fraction) ? fraction : 0))
  return Math.round(clamped * 100)
}

/**
 * The progress of a map, written into the atlas's store — where the interface reads it: the loading screen while the
 * atlas opens (ATLAS-523), the cartouche for a map made after the first (the dev, 2026-11-28: « une barre comme celle
 * de l'écran de chargement … en React »). The fraction becomes a whole percentage here, once, so the store can tell a
 * report that changes nothing.
 * @param store - the atlas's store
 * @returns the port the map's drawing reports to
 */
export function storeProgress(store: AtlasStore): ProgressPort {
  return {
    begin: (label) => {
      store.getState().loadingBegan(label)
    },
    report: (fraction, label) => {
      store.getState().loadingReported(progressPercent(fraction), label)
    },
    end: () => {
      store.getState().loadingEnded()
    },
  }
}
