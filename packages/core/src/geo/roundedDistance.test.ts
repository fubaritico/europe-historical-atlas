import { describe, expect, it } from 'vitest'

import { KEPT_EDGE_KM, roundedDistanceField } from './roundedDistance'
import { signedDistanceField } from './signedDistance'

import type { GeoBounds } from './mercator'
import type { GridPoint } from './signedDistance'

/** Ten degrees square on the equator: about 1,113 km a side. */
const BOUNDS: GeoBounds = { west: 0, east: 10, south: -5, north: 5 }

/** A square of about 557 km a side, in the middle. */
const SQUARE: GridPoint[] = [
  { u: 0.25, v: 0.25 },
  { u: 0.75, v: 0.25 },
  { u: 0.75, v: 0.75 },
  { u: 0.25, v: 0.75 },
]

describe('roundedDistanceField', () => {
  const plain = signedDistanceField([SQUARE], BOUNDS, 160)
  const rounded = roundedDistanceField([SQUARE], BOUNDS, 60, 40)

  describe('happy path', () => {
    it('is less deep than the plain distance toward a corner, so a line at one depth turns round it', () => {
      expect(rounded(0.29, 0.29)).toBeGreaterThan(plain(0.29, 0.29) + 5)
    })

    // The blur reads the box's edge past it, never the outside: a kilometre or two at this depth.
    it('keeps the depth facing the middle of a side, to two kilometres', () => {
      expect(Math.abs(rounded(0.3, 0.5) - plain(0.3, 0.5))).toBeLessThan(2)
    })
  })

  describe('variants', () => {
    it('is the plain distance outside and down to the edge it keeps', () => {
      for (const [u, v] of [
        [0.2, 0.5],
        [0.25, 0.5],
        [0.255, 0.5],
        [0.255, 0.255],
      ] as const)
        expect(rounded(u, v)).toBe(plain(u, v))
    })
  })

  describe('managed errors', () => {
    it('refuses a reach that is no number, as the plain distance does', () => {
      expect(() => roundedDistanceField([SQUARE], BOUNDS, Number.NaN, 40)).toThrow(/reach/)
    })
  })

  describe('unmanaged errors', () => {
    it('stays NaN for a position that is not a number', () => {
      expect(rounded(Number.NaN, 0.5)).toBeNaN()
    })
  })

  describe('edge cases', () => {
    it('never comes out shallower than the kept edge, in the sharpest corner', () => {
      for (let step = 0.26; step < 0.5; step += 0.005)
        if (plain(step, step) < -KEPT_EDGE_KM)
          expect(rounded(step, step)).toBeLessThanOrEqual(-KEPT_EDGE_KM)
    })

    it('answers as far outside everywhere for no ring, and for a ring with no height', () => {
      const flat = [
        { u: 0.2, v: 0.5 },
        { u: 0.8, v: 0.5 },
      ]
      expect(roundedDistanceField([], BOUNDS, 60, 40)(0.5, 0.5)).toBeGreaterThan(0)
      expect(roundedDistanceField([flat], BOUNDS, 60, 40)(0.5, 0.4)).toBeGreaterThan(0)
    })
  })
})
