import { describe, expect, it, vi } from 'vitest'

import { pageIdle } from './pageIdle'

describe('pageIdle', () => {
  describe('happy path', () => {
    it('runs through the browser’s idle callback where it has one', () => {
      const requestIdleCallback = vi.fn((callback: () => void) => {
        callback()
        return 1
      })
      const setTimeout = vi.fn(() => 2)
      const run = vi.fn()
      pageIdle({ requestIdleCallback, setTimeout }, 50)(run)
      expect(run).toHaveBeenCalledOnce()
      expect(setTimeout).not.toHaveBeenCalled()
    })
  })

  describe('variants', () => {
    it('stands a timeout of the delay given in for a browser with no idle callback', () => {
      const setTimeout = vi.fn((handler: () => void) => {
        handler()
        return 2
      })
      const run = vi.fn()
      pageIdle({ setTimeout }, 50)(run)
      expect(setTimeout).toHaveBeenCalledWith(run, 50)
      expect(run).toHaveBeenCalledOnce()
    })
  })

  // L3, L4: N/A — a scheduler over two functions of the window, no value from outside.
  // L5: N/A — nothing held between two calls.
})
