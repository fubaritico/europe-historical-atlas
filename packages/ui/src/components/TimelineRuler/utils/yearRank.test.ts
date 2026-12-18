import { describe, expect, it } from 'vitest'

import { yearRank } from './yearRank'

describe('yearRank', () => {
  describe('happy path', () => {
    it('ranks every fifth century highest', () => {
      expect(yearRank(1000)).toBe(5)
      expect(yearRank(1500)).toBe(5)
    })
  })

  describe('variants', () => {
    it('ranks every second century in the middle, the others lowest', () => {
      expect(yearRank(1200)).toBe(2)
      expect(yearRank(1100)).toBe(1)
    })
  })

  describe('managed errors', () => {
    // L3: N/A — the ruler hands it the centuries it writes, nothing else.
    it('ranks the year 0 as a fifth century', () => {
      expect(yearRank(0)).toBe(5)
    })
  })

  describe('unmanaged errors', () => {
    // L4: N/A — a number in, one of three ranks out; no async work.
    it('ranks a year that is not a number lowest', () => {
      expect(yearRank(Number.NaN)).toBe(1)
    })
  })

  describe('edge cases', () => {
    it('ranks 500, the first map, highest', () => {
      expect(yearRank(500)).toBe(5)
    })
  })
})
