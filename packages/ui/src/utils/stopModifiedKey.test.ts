import { describe, expect, it, vi } from 'vitest'

import { stopModifiedKey } from './stopModifiedKey'

/** A key event with the modifiers given. */
const key = (held: Partial<Record<'altKey' | 'ctrlKey' | 'metaKey', boolean>>) => ({
  altKey: false,
  ctrlKey: false,
  metaKey: false,
  ...held,
  stopPropagation: vi.fn(),
})

describe('stopModifiedKey', () => {
  describe('happy path', () => {
    it('stops a key held with ‹alt› and says it is the browser’s', () => {
      const event = key({ altKey: true })
      expect([stopModifiedKey(event), event.stopPropagation.mock.calls.length]).toEqual([true, 1])
    })
  })

  describe('variants', () => {
    it('takes ‹ctrl› and ‹cmd› as ‹alt›', () => {
      expect([
        stopModifiedKey(key({ ctrlKey: true })),
        stopModifiedKey(key({ metaKey: true })),
      ]).toEqual([true, true])
    })
  })

  // L3: N/A — nothing is refused. L4: N/A — no async, no lookup.

  describe('edge cases', () => {
    it('leaves a key with no modifier alone, never stopped', () => {
      const event = key({})
      expect([stopModifiedKey(event), event.stopPropagation.mock.calls.length]).toEqual([false, 0])
    })
  })
})
