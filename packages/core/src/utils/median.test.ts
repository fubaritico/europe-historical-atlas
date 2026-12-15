import { describe, expect, it } from 'vitest'

import { upperMedian } from './median'

/**
 * What a full sort gives at the middle — the reference the selection must match.
 * @param values - the numbers
 * @returns the value at `⌊length / 2⌋` once sorted
 */
function sortedMiddle(values: readonly number[]): number {
  return Float64Array.from(values).sort()[values.length >> 1] ?? Number.NaN
}

/**
 * A list of numbers drawn from a seed, so a failure can be replayed.
 * @param length - how many
 * @param seed - the seed
 * @param spread - how many distinct values at most
 * @returns the numbers
 */
function drawn(length: number, seed: number, spread: number): number[] {
  let state = seed
  return Array.from({ length }, () => {
    state = (state * 1103515245 + 12345) % 2 ** 31
    return (state % spread) - spread / 2
  })
}

describe('upperMedian', () => {
  describe('happy path', () => {
    it('gives the middle value of an odd count', () => {
      expect(upperMedian(Float64Array.from([5, 1, 3]))).toBe(3)
    })
  })

  describe('variants', () => {
    it('gives the higher of the two middle values of an even count, as the sort read at half the length did', () => {
      expect(upperMedian(Float64Array.from([4, 1, 3, 2]))).toBe(3)
    })

    it('matches the sorted middle on lists of many lengths and many repeats', () => {
      for (const [length, spread] of [
        [1, 10],
        [2, 2],
        [17, 3],
        [100, 1000],
        [2401, 7],
        [10_000, 100_000],
      ] as const) {
        for (const seed of [1, 2, 3]) {
          const values = drawn(length, seed, spread)
          expect(upperMedian(Float64Array.from(values))).toBe(sortedMiddle(values))
        }
      }
    })

    it('reads negative values and values of many digits as numbers', () => {
      expect(upperMedian(Float64Array.from([100, 9, -12, 10, 9]))).toBe(9)
    })
  })

  describe('managed errors', () => {
    it('gives NaN for no value', () => {
      expect(upperMedian(new Float64Array(0))).toBeNaN()
    })
  })

  // L4: N/A — a NaN among the values is outside the contract (said in its JSDoc); nothing asynchronous.

  describe('edge cases', () => {
    it('gives the one value of a list of one, and of a list all equal', () => {
      expect([
        upperMedian(Float64Array.from([7])),
        upperMedian(new Float64Array(9).fill(2)),
      ]).toEqual([7, 2])
    })

    it('matches the sorted middle on a list already sorted, and sorted backwards', () => {
      const up = Array.from({ length: 1001 }, (_, k) => k)
      expect([
        upperMedian(Float64Array.from(up)),
        upperMedian(Float64Array.from([...up].reverse())),
      ]).toEqual([500, 500])
    })
  })
})
