import { afterEach, describe, expect, it, vi } from 'vitest'

import { tileFailures } from './tileFailures'

afterEach(() => {
  vi.restoreAllMocks()
})

/**
 * The notices over a year shown that the test moves by hand.
 * @param shown - the year on screen first
 * @returns the notices, the notice's spy, and how to show another year
 */
function setup(shown: number | null = 1100) {
  let year = shown
  const listeners: ((year: number | null) => void)[] = []
  const report = vi.fn<(year: number) => void>()
  const failures = tileFailures({
    shownYear: () => year,
    onShown: (listener) => {
      listeners.push(listener)
      return () => {
        listeners.splice(listeners.indexOf(listener), 1)
      }
    },
    report,
  })
  const show = (next: number | null): void => {
    year = next
    for (const listener of [...listeners]) listener(next)
  }
  return { failures, report, show, listeners }
}

describe('tileFailures', () => {
  describe('happy path', () => {
    // A tile of the map on screen given up: the reader is told at once, as before.
    it('tells at once a failure of the map shown', () => {
      const { failures, report } = setup(1100)
      failures.giveUp(1100)
      expect(report).toHaveBeenCalledWith(1100)
    })
  })

  describe('variants', () => {
    // A tile of 1200, prepared in the background while 1100 is shown: nothing on screen over 1100, a line in the
    // console; the notice comes the moment 1200 is shown.
    it('holds a failure of a map prepared in the background until that map is shown', () => {
      const { failures, report, show } = setup(1100)
      const error = vi.spyOn(console, 'error').mockImplementation(() => undefined)
      failures.giveUp(1200)
      expect(report).not.toHaveBeenCalled()
      expect(error).toHaveBeenCalledTimes(1)
      show(1200)
      expect(report).toHaveBeenCalledWith(1200)
    })

    // Copilot's review of PR #7: 1200's tiles given up in the background, then its layer rebuilt — the network back —
    // and shown healthy: the old failure is not told over it.
    it('lets a held failure go when its year’s layer is built anew, the new one telling its own', () => {
      const { failures, report, show } = setup(1100)
      vi.spyOn(console, 'error').mockImplementation(() => undefined)
      failures.giveUp(1200)
      failures.forget(1200)
      show(1200)
      expect(report).not.toHaveBeenCalled()
      failures.giveUp(1200)
      expect(report).toHaveBeenCalledWith(1200)
    })
  })

  describe('managed errors', () => {
    // The reader goes elsewhere: the held failure of 1200 is not told over 1300.
    it('tells a held failure over no other map', () => {
      const { failures, report, show } = setup(1100)
      vi.spyOn(console, 'error').mockImplementation(() => undefined)
      failures.giveUp(1200)
      show(1300)
      expect(report).not.toHaveBeenCalled()
    })
  })

  describe('unmanaged errors', () => {
    // Before the first map is on screen every failure is a background one: held, said in the console.
    it('holds a failure that comes before any map is shown', () => {
      const { failures, report, show } = setup(null)
      vi.spyOn(console, 'error').mockImplementation(() => undefined)
      failures.giveUp(1100)
      expect(report).not.toHaveBeenCalled()
      show(1100)
      expect(report).toHaveBeenCalledWith(1100)
    })
  })

  describe('edge cases', () => {
    // Told once: shown, left and shown again, 1200's held failure is not told a second time.
    it('tells a held failure once', () => {
      const { failures, report, show } = setup(1100)
      vi.spyOn(console, 'error').mockImplementation(() => undefined)
      failures.giveUp(1200)
      show(1200)
      show(1100)
      show(1200)
      expect(report).toHaveBeenCalledTimes(1)
    })

    // Torn down, it listens no more.
    it('stops listening once disposed', () => {
      const { failures, listeners } = setup(1100)
      failures.dispose()
      expect(listeners).toHaveLength(0)
    })
  })
})
