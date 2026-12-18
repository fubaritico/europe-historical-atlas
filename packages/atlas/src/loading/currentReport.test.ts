import { describe, expect, it, vi } from 'vitest'

import { currentReport } from './currentReport'

describe('currentReport', () => {
  describe('happy path', () => {
    it('passes the progress on while the change is current', () => {
      const report = vi.fn()
      currentReport(report, () => true)(0.4, 'bake')
      expect(report).toHaveBeenCalledWith(0.4, 'bake')
    })
  })

  describe('variants', () => {
    it('stops at once when the change is overtaken, and does not start again', () => {
      const report = vi.fn()
      let current = true
      const gated = currentReport(report, () => current)
      gated(0.2, 'bake')
      current = false
      gated(0.6, 'borders')
      expect(report.mock.calls).toEqual([[0.2, 'bake']])
    })
  })

  describe('managed errors', () => {
    // L3: N/A — nothing is refused: an overtaken change's progress is simply not said.
    it('says nothing of a change overtaken before its first step', () => {
      const report = vi.fn()
      currentReport(report, () => false)(0, 'bake')
      expect(report).not.toHaveBeenCalled()
    })
  })

  describe('unmanaged errors', () => {
    it('lets a failing report through, not swallowed', () => {
      const failing = currentReport(
        () => {
          throw new Error('bar gone')
        },
        () => true
      )
      expect(() => {
        failing(0.5, 'bake')
      }).toThrow('bar gone')
    })
  })

  describe('edge cases', () => {
    it('asks whether the change is current at each step, never once for all', () => {
      const isCurrent = vi.fn(() => true)
      const gated = currentReport(vi.fn(), isCurrent)
      gated(0.1, 'bake')
      gated(0.2, 'bake')
      expect(isCurrent).toHaveBeenCalledTimes(2)
    })
  })
})
