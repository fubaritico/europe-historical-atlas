import { describe, expect, it } from 'vitest'

import { fractionOfYear, timelineSpanOf, timelineTicks, yearAtFraction } from './timelineScale'

const MAPS = [500, 1100, 1200, 1300, 1400]

describe('timelineScale', () => {
  describe('happy path', () => {
    it('spans the maps from the hundred of the first to the hundred after the last', () => {
      expect(timelineSpanOf(MAPS)).toEqual({ start: 500, end: 1500 })
    })

    it('places a year and finds it back', () => {
      const span = { start: 500, end: 1500 }
      expect(fractionOfYear(span, 1100)).toBe(0.6)
      expect(yearAtFraction(span, 0.6)).toBe(1100)
    })

    it('graduates every decade and marks the centuries', () => {
      const ticks = timelineTicks({ start: 500, end: 700 })
      expect(ticks).toHaveLength(21)
      expect(ticks.filter((tick) => tick.major).map((tick) => tick.year)).toEqual([500, 600, 700])
    })
  })

  describe('variants', () => {
    it('reads the maps in any order', () => {
      expect(timelineSpanOf([1300, 500, 1100])).toEqual({ start: 500, end: 1400 })
    })

    it('takes a map not on a hundred down to its hundred', () => {
      expect(timelineSpanOf([1066, 1453])).toEqual({ start: 1000, end: 1500 })
    })

    it('rounds a point to the nearest whole year', () => {
      expect(yearAtFraction({ start: 500, end: 1500 }, 0.60049)).toBe(1100)
      expect(yearAtFraction({ start: 500, end: 1500 }, 0.6006)).toBe(1101)
    })
  })

  describe('managed errors', () => {
    it('has no span when there is no map', () => {
      expect(timelineSpanOf([])).toBeNull()
    })
  })

  describe('unmanaged errors', () => {
    // A broken year stays visibly broken (loud propagation, rules/error-handling.md): never a plausible place.
    it('lets a year that is not a number through as not a number', () => {
      expect(fractionOfYear({ start: 500, end: 1500 }, Number.NaN)).toBeNaN()
    })
  })

  describe('edge cases', () => {
    it('holds a year outside the span at its ends', () => {
      const span = { start: 500, end: 1500 }
      expect(fractionOfYear(span, 200)).toBe(0)
      expect(fractionOfYear(span, 2000)).toBe(1)
    })

    it('holds a point outside the ruler at its ends', () => {
      const span = { start: 500, end: 1500 }
      expect(yearAtFraction(span, -0.3)).toBe(500)
      expect(yearAtFraction(span, 1.4)).toBe(1500)
    })

    it('spans one century for a single map on a hundred', () => {
      expect(timelineSpanOf([1100])).toEqual({ start: 1100, end: 1200 })
    })
  })
})
