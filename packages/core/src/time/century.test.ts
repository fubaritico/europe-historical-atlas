import { describe, expect, it } from 'vitest'

import { centuryOfYear } from './century'

describe('centuryOfYear', () => {
  describe('happy path', () => {
    it('puts 1100 in the 11th century and 1101 in the 12th', () => {
      expect(centuryOfYear(1100)).toBe(11)
      expect(centuryOfYear(1101)).toBe(12)
    })
  })

  // L2: N/A — one way of counting, the historians'.

  // L3: N/A — nothing to fail on but the year itself, below.

  describe('managed errors', () => {
    it('refuses the year 0, a year before Christ and a part of a year', () => {
      expect(() => centuryOfYear(0)).toThrow(RangeError)
      expect(() => centuryOfYear(-44)).toThrow(RangeError)
      expect(() => centuryOfYear(1100.5)).toThrow(RangeError)
    })
  })

  describe('edge cases', () => {
    it('puts the years 1 and 100 in the 1st century, 101 in the 2nd', () => {
      expect(centuryOfYear(1)).toBe(1)
      expect(centuryOfYear(100)).toBe(1)
      expect(centuryOfYear(101)).toBe(2)
    })
  })
})
