import { describe, expect, it } from 'vitest'

import { workerSteps } from './workerSteps'

import type { ComputePhase } from '@europe-historical-atlas/core/pipeline/mapCompute'

/**
 * The steps over a share of the bar, and what they reported.
 * @returns the steps and the reports, in order
 */
function setup() {
  const said: [number, ComputePhase][] = []
  const steps = workerSteps(
    (fraction, phase) => {
      said.push([Number(fraction.toFixed(3)), phase])
    },
    { from: 0.29, to: 0.87 }
  )
  return { steps, said }
}

// EHA-595: the bar stood still at 29 % through the whole of the worker's work.
describe('workerSteps', () => {
  describe('happy path', () => {
    it('says the overlaps, the cut and the tribes in turn, each further along the share', () => {
      const { steps, said } = setup()
      steps.overlaps()
      steps.cut()
      steps.cutDone('arrays')
      expect(said).toEqual([
        [0.29, 'overlaps'],
        [0.522, 'cut'],
        [0.812, 'tribes'],
      ])
    })

    it('hands back what each step gave, untouched', () => {
      const { steps } = setup()
      expect([steps.cutDone('arrays'), steps.tribesDone('patches')]).toEqual(['arrays', 'patches'])
    })
  })

  describe('edge cases', () => {
    it('does not announce the tribes once they are measured', () => {
      const { steps, said } = setup()
      steps.tribesDone(null)
      steps.cutDone(null)
      expect(said).toEqual([])
    })
  })

  // L2, L3, L4: N/A — a report called at fixed points, nothing refused.
})
