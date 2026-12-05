import { describe, expect, it } from 'vitest'

import { pressedFromKeyboard } from './pressedFromKeyboard'

describe('pressedFromKeyboard', () => {
  describe('happy path', () => {
    it('reads a click with no pointer press as the keyboard’s', () => {
      expect(pressedFromKeyboard({ detail: 0 })).toBe(true)
    })
  })

  describe('variants', () => {
    it('reads a single and a double press of the pointer as the pointer’s', () => {
      expect([1, 2].map((detail) => pressedFromKeyboard({ detail }))).toEqual([false, false])
    })
  })

  // L3, L4: N/A — a number in, a boolean out; nothing is handled.
  // L5: N/A — `detail` is a count, never negative.
})
