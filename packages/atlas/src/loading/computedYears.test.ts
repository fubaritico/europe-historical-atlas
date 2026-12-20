import { describe, expect, it, vi } from 'vitest'

import { createComputedYears } from './computedYears'

import type { ProgressReport } from '@europe-historical-atlas/core/pipeline/mapCompute'

// ATLAS-396, the dev, 2026-11-10: a map being prepared is joined by the click on it, never computed twice.

/**
 * A compute that resolves when told to.
 * @returns the compute, a spy, and its resolver
 */
function deferredCompute() {
  let resolve: (value: string) => void = () => undefined
  let reject: (error: unknown) => void = () => undefined
  // Where the register asked the compute to say its steps.
  let say: ProgressReport = () => undefined
  const promise = new Promise<string>((ok, ko) => {
    resolve = ok
    reject = ko
  })
  const compute = vi.fn((report: ProgressReport) => {
    say = report
    return promise
  })
  return {
    compute,
    resolve,
    reject,
    say: (fraction: number) => {
      say(fraction, 'tribes')
    },
  }
}

describe('createComputedYears', () => {
  describe('happy path', () => {
    it('hands the click the very compute in flight for its year', async () => {
      const register = createComputedYears<string>()
      const { compute, resolve } = deferredCompute()
      const started = register.start(1300, 'stamp', compute)
      const taken = register.take(1300, 'stamp')
      resolve('1300 cut')
      expect([taken?.result === started, await taken?.result, compute.mock.calls.length]).toEqual([
        true,
        '1300 cut',
        1,
      ])
    })
  })

  describe('variants', () => {
    it('starts no second compute for a year in flight under the same stamp', () => {
      const register = createComputedYears<string>()
      const first = deferredCompute()
      const second = deferredCompute()
      void register.start(1300, 'stamp', first.compute)
      void register.start(1300, 'stamp', second.compute)
      expect([first.compute.mock.calls.length, second.compute.mock.calls.length]).toEqual([1, 0])
    })

    it('starts a new compute when the settings changed since the one in flight', () => {
      const register = createComputedYears<string>()
      const first = deferredCompute()
      const second = deferredCompute()
      void register.start(1300, 'before', first.compute)
      void register.start(1300, 'after', second.compute)
      expect(second.compute.mock.calls.length).toBe(1)
    })

    it('lets the click have nothing of a compute started under other settings', () => {
      const register = createComputedYears<string>()
      void register.start(1300, 'before', deferredCompute().compute)
      expect([register.take(1300, 'after'), register.take(1300, 'before')]).toEqual([null, null])
    })

    it('keeps the window’s years and lets the others go', () => {
      const register = createComputedYears<string>()
      for (const year of [1100, 1200, 1300])
        void register.start(year, 'stamp', deferredCompute().compute)
      register.keepOnly([1200, 1300])
      expect([
        register.take(1100, 'stamp'),
        register.take(1200, 'stamp') !== null,
        register.take(1300, 'stamp') !== null,
      ]).toEqual([null, true, true])
    })

    // Copilot's review of PR #7: a compute taken by the reader is the taker's — the map prepared aside must know it.
    it('holds a compute until it is taken, let go or replaced, and no other', () => {
      const register = createComputedYears<string>()
      const first = register.start(1300, 'stamp', deferredCompute().compute)
      const held = register.holds(1300, first)
      register.take(1300, 'stamp')
      const taken = register.holds(1300, first)
      const second = register.start(1300, 'stamp', deferredCompute().compute)
      expect([held, taken, register.holds(1300, first), register.holds(1300, second)]).toEqual([
        true,
        false,
        false,
        true,
      ])
      register.forget(1300)
      expect(register.holds(1300, second)).toBe(false)
    })

    it('forgets a year set aside', () => {
      const register = createComputedYears<string>()
      void register.start(1300, 'stamp', deferredCompute().compute)
      register.forget(1300)
      expect(register.take(1300, 'stamp')).toBeNull()
    })
  })

  // EHA-595, the dev, 2026-11-30: the bar stayed empty on a click that joined a map computed ahead.
  describe('progress', () => {
    it('hands the click the step the compute stands at, then every step it says after', () => {
      const register = createComputedYears<string>()
      const { compute, say } = deferredCompute()
      void register.start(1300, 'stamp', compute)
      say(0.2)
      say(0.4)
      const bar = vi.fn<ProgressReport>()
      register.take(1300, 'stamp')?.follow(bar)
      say(0.9)
      expect(bar.mock.calls).toEqual([
        [0.4, 'tribes'],
        [0.9, 'tribes'],
      ])
    })

    it('says nothing to the bar before the compute’s first step', () => {
      const register = createComputedYears<string>()
      void register.start(1300, 'stamp', deferredCompute().compute)
      const bar = vi.fn<ProgressReport>()
      register.take(1300, 'stamp')?.follow(bar)
      expect(bar).not.toHaveBeenCalled()
    })
  })

  describe('managed errors', () => {
    it('leaves a failed compute to whoever awaits it, and lets a later try start again', async () => {
      const register = createComputedYears<string>()
      const failing = deferredCompute()
      const started = register.start(1300, 'stamp', failing.compute)
      failing.reject(new Error('network'))
      await expect(started).rejects.toThrow('network')
      const again = deferredCompute()
      void register.start(1300, 'stamp', again.compute)
      expect(again.compute.mock.calls.length).toBe(1)
    })
  })

  describe('unmanaged errors', () => {
    it('keeps a newer compute when an older one of the same year fails after it', async () => {
      const register = createComputedYears<string>()
      const old = deferredCompute()
      const oldResult = register.start(1300, 'before', old.compute)
      const fresh = deferredCompute()
      const freshResult = register.start(1300, 'after', fresh.compute)
      old.reject(new Error('late failure'))
      await expect(oldResult).rejects.toThrow('late failure')
      expect(register.take(1300, 'after')?.result).toBe(freshResult)
    })
  })

  describe('edge cases', () => {
    it('hands nothing for a year never started', () => {
      expect(createComputedYears<string>().take(1300, 'stamp')).toBeNull()
    })
  })
})
