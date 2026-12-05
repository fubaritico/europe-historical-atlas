import { YEAR_BAKE_STEPS } from '@europe-historical-atlas/core/pipeline/bakeProgress'

import type { YearBakeStep } from '@europe-historical-atlas/core/pipeline/bakeProgress'

/** Where a step stands against the one under way. */
export type StepState = 'done' | 'current' | 'waiting'

/** One line of the window's list. */
export interface StepRow {
  /** The step. */
  readonly step: YearBakeStep
  /** Done, under way, or still to come. */
  readonly state: StepState
}

/**
 * Every step of the generation, each placed against the one under way.
 * @param current - the step under way, or `null` before the first
 * @returns the steps in the order they run, each with where it stands
 */
export function stepRows(current: YearBakeStep | null): StepRow[] {
  const at = current === null ? -1 : YEAR_BAKE_STEPS.indexOf(current)
  return YEAR_BAKE_STEPS.map((step, index) => ({
    step,
    state: index < at ? 'done' : index === at ? 'current' : 'waiting',
  }))
}
