/**
 * The steps of a year's work in the worker, said on the loading bar as each starts (EHA-595, the dev, 2026-11-29: the
 * bar stood still at 29 % while the overlaps were settled, the polities cut and the tribes measured — *« ça reste
 * bloqué, et puis c'est tout »*). Pure: a report in, the steps to call out.
 *
 * **The bar moves by steps, not continuously**: a step says its name and where the bar stands when it starts; a long
 * one stays on its figure until the next.
 */

import type { ProgressReport } from '@europe-historical-atlas/core/pipeline/mapCompute'

/**
 * How the worker's share divides among its three steps. **Estimated, not measured**: from 1200's costs on the dev
 * server (overlaps 4 s, cut and bands 5 s — `known-issues/atlas.md`); a year computed ahead runs through them in a
 * moment.
 */
export const WORKER_SPLIT = { overlaps: 0, cut: 0.4, tribes: 0.9 }

/** The worker's steps of a year, each said once. */
export interface WorkerSteps {
  /** The settling starts: the overlaps. */
  readonly overlaps: () => void
  /** The settling is over; the polities are cut, each vassal with its band. */
  readonly cut: () => void
  /**
   * The cut is over: the tribes are said, when they are still being measured.
   * @param value - what the cut gave
   * @returns it, untouched
   */
  readonly cutDone: <T>(value: T) => T
  /**
   * The tribes are measured: they are no longer announced.
   * @param value - what the measure gave
   * @returns it, untouched
   */
  readonly tribesDone: <T>(value: T) => T
}

/**
 * The worker's steps over a share of a bar.
 * @param report - where the progress goes, with the step running
 * @param share - the part of the bar the worker's work covers
 * @param share.from - where it starts
 * @param share.to - where it ends
 * @returns the steps to call as the work goes
 */
export function workerSteps(
  report: ProgressReport,
  share: { readonly from: number; readonly to: number }
): WorkerSteps {
  let tribesPending = true
  const at = (within: number): number => share.from + (share.to - share.from) * within
  return {
    overlaps: () => {
      report(at(WORKER_SPLIT.overlaps), 'overlaps')
    },
    cut: () => {
      report(at(WORKER_SPLIT.cut), 'cut')
    },
    cutDone: (value) => {
      // A step already over is not announced: the tribes may have been measured before the cut ended.
      if (tribesPending) report(at(WORKER_SPLIT.tribes), 'tribes')
      return value
    },
    tribesDone: (value) => {
      tribesPending = false
      return value
    },
  }
}
