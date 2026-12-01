import { describe, expect, it } from 'vitest'

import { squaredDistanceToSegment } from './segmentDistance'

describe('squaredDistanceToSegment', () => {
  describe('happy path', () => {
    it('measures across to the segment, square to it', () => {
      expect(squaredDistanceToSegment(1, 2, [0, 0, 4, 0])).toBe(4)
    })
  })

  describe('variants', () => {
    it('measures to the nearer end past either end', () => {
      expect(squaredDistanceToSegment(-3, 4, [0, 0, 4, 0])).toBe(25)
      expect(squaredDistanceToSegment(7, 4, [0, 0, 4, 0])).toBe(25)
    })

    it('measures along a slanted segment', () => {
      expect(squaredDistanceToSegment(0, 2, [0, 0, 2, 2])).toBeCloseTo(2)
    })
  })

  // L3, L4: N/A — arithmetic on numbers; a NaN goes through as NaN.

  describe('edge cases', () => {
    it('measures to the point itself for a segment of no length', () => {
      expect(squaredDistanceToSegment(3, 4, [0, 0, 0, 0])).toBe(25)
    })

    it('is nought on the segment', () => {
      expect(squaredDistanceToSegment(2, 0, [0, 0, 4, 0])).toBe(0)
    })
  })
})
