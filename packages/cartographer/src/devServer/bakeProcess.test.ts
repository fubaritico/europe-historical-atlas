import { describe, expect, it, vi } from 'vitest'

import { createBakeProcess } from './bakeProcess'

import type { BakeChild } from './bakeProcess'
import type { YearBakeStep } from '@europe-historical-atlas/core/pipeline/bakeProgress'

// CARTO-648, the dev, 2026-12-05: the steps said as `bake:year` runs them, « Annuler » stopping it, the half file removed.

/** A stand-in process, driven by the test. */
function fakeChild(stoppedWith: number | null = null) {
  let output: (text: string) => void = () => undefined
  let exit: (code: number | null) => void = () => undefined
  let error: (cause: unknown) => void = () => undefined
  const stop = vi.fn(() => {
    // A signal stops it: no exit code — or, through pnpm, the code it chose (143).
    exit(stoppedWith)
  })
  const child: BakeChild = {
    onOutput: (listener) => (output = listener),
    onExit: (listener) => (exit = listener),
    onError: (listener) => (error = listener),
    stop,
  }
  return {
    child,
    stop,
    say: (text: string) => {
      output(text)
    },
    exit: (code: number | null) => {
      exit(code)
    },
    fail: (cause: unknown) => {
      error(cause)
    },
  }
}

/**
 * The runner over a fake process.
 * @returns the runner, the process, the half files' removal and the steps told
 */
function runner(stoppedWith: number | null = null) {
  const fake = fakeChild(stoppedWith)
  const removeParts = vi.fn()
  const server = new AbortController()
  let clock = 1000
  const run = createBakeProcess({
    start: () => fake.child,
    removeParts,
    now: () => (clock += 2500),
    closing: server.signal,
  })
  const steps: YearBakeStep[] = []
  const controller = new AbortController()
  const outcome = run(1200, { onStep: (step) => steps.push(step), signal: controller.signal })
  return { fake, removeParts, steps, controller, server, outcome }
}

describe('createBakeProcess', () => {
  describe('happy path', () => {
    it('tells each step the command announces, then the time it took', async () => {
      const { fake, steps, outcome, removeParts } = runner()
      fake.say('[bake] 1200: start names\n[bake] 1200: names in 3.0 s\n')
      fake.say('[bake] 1200: start overlaps\n')
      fake.exit(0)
      expect(await outcome).toEqual({ ok: true, seconds: 2.5 })
      expect(steps).toEqual(['names', 'overlaps'])
      expect(removeParts).not.toHaveBeenCalled()
    })
  })

  describe('variants', () => {
    // Mutation: reading each piece as it comes would miss a line cut in two.
    it('reads a line that arrives in pieces once it is whole', () => {
      const { fake, steps } = runner()
      fake.say('[bake] 1200: sta')
      expect(steps).toEqual([])
      fake.say('rt bands\n')
      expect(steps).toEqual(['bands'])
    })
  })

  describe('managed errors', () => {
    it('stops the command when the page leaves, removes its half file, and says it was cancelled', async () => {
      const { fake, controller, outcome, removeParts } = runner()
      controller.abort()
      expect(fake.stop).toHaveBeenCalledTimes(1)
      expect(await outcome).toEqual({
        ok: false,
        reason: 'stopped by the page or the dev server',
        cancelled: true,
      })
      expect(removeParts).toHaveBeenCalledWith(1200)
    })

    // Review ARCH-001: a server closed mid-generation leaves no process writing on after it.
    it('stops the command when the dev server closes, as « Annuler » does', async () => {
      const { fake, server, outcome, removeParts } = runner()
      server.abort()
      expect(fake.stop).toHaveBeenCalledTimes(1)
      expect((await outcome).ok).toBe(false)
      expect(removeParts).toHaveBeenCalledWith(1200)
    })

    // Mutation: reading exit code 0 alone as done would show a stopped generation as finished (review QUAL-002).
    it('reads a stopped command as cancelled whatever its exit code', async () => {
      const { controller, outcome, removeParts } = runner(0)
      controller.abort()
      expect(await outcome).toMatchObject({ ok: false, cancelled: true })
      expect(removeParts).toHaveBeenCalledWith(1200)
    })

    it('answers the command’s last words when it ends badly, and removes its half file', async () => {
      const { fake, outcome, removeParts } = runner()
      fake.say('[bake] 1200: start bands\nError: a distance is broken\n')
      fake.exit(1)
      expect(await outcome).toEqual({
        ok: false,
        reason: 'Error: a distance is broken',
        cancelled: false,
      })
      expect(removeParts).toHaveBeenCalledWith(1200)
    })
  })

  describe('unmanaged errors', () => {
    it('rejects when the command cannot start at all, and stops nothing after', async () => {
      const { fake, controller, outcome } = runner()
      fake.fail(new Error('spawn pnpm ENOENT'))
      await expect(outcome).rejects.toThrow('spawn pnpm ENOENT')
      controller.abort()
      expect(fake.stop).not.toHaveBeenCalled()
    })
  })

  describe('edge cases', () => {
    it('stops nothing once the command has ended', async () => {
      const { fake, controller, server, outcome } = runner()
      fake.exit(0)
      await outcome
      controller.abort()
      server.abort()
      expect(fake.stop).not.toHaveBeenCalled()
    })

    it('stops at once a command whose page left before it started', async () => {
      const fake = fakeChild()
      const controller = new AbortController()
      controller.abort()
      const outcome = createBakeProcess({
        start: () => fake.child,
        removeParts: () => undefined,
        now: () => 0,
        closing: new AbortController().signal,
      })(1200, { onStep: () => undefined, signal: controller.signal })
      expect(fake.stop).toHaveBeenCalledTimes(1)
      expect((await outcome).ok).toBe(false)
    })
  })
})
