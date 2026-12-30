import { describe, expect, it } from 'vitest'

import { UNMEASURED_BAND_KM } from '../data/vassalBand'

import { fillBuffers } from './fillBuffers'
import { cutYearFills } from './vassalBands'

import type { FillGeometry } from './fillBuffers'

const SQUARE = [
  { u: 0.25, v: 0.25 },
  { u: 0.75, v: 0.25 },
  { u: 0.75, v: 0.75 },
  { u: 0.25, v: 0.75 },
]

const GRID = { segX: 4, segY: 4 }

const BAND = { bounds: { west: 0, east: 10, south: 40, north: 50 }, reachKm: 40 }

const TINT = { r: 200, g: 40, b: 10 }

/**
 * A square laid over a 4 × 4 grid, every node at one height, overridable.
 * @param over - what to change
 * @param heights - one height a node, row by row from the north
 * @returns the geometry
 */
function geometry(
  over: Partial<FillGeometry> = {},
  heights: Float32Array = new Float32Array(25).fill(2)
): FillGeometry {
  return {
    fills: cutYearFills([{ rings: [SQUARE] }], GRID, null),
    tintLevels: [[TINT]],
    bandDepths: [0],
    grid: GRID,
    nodes: { array: heights, stride: 1, offset: 0 },
    worldWidth: 10,
    worldDepth: 10,
    ...over,
  }
}

describe('fillBuffers', () => {
  describe('happy path', () => {
    it('lays every vertex at the relief’s height, in world space, its territory’s tint on it', () => {
      const { positions, tints, indices } = fillBuffers(geometry())
      const ys = positions.filter((_, k) => k % 3 === 1)
      expect(new Set(ys)).toEqual(new Set([2]))
      expect(Math.min(...positions.filter((_, k) => k % 3 === 0))).toBeCloseTo(-2.5, 6)
      expect(Array.from(tints[0]?.slice(0, 4) ?? [])).toEqual([200, 40, 10, 255])
      expect(indices.length % 3).toBe(0)
    })
  })

  describe('variants', () => {
    it('reads one height a node, row by row from the north', () => {
      // The north half at 0, the south half at 8: the square straddles both.
      const heights = Float32Array.from({ length: 25 }, (_, node) => (node < 10 ? 0 : 8))
      const ys = fillBuffers(geometry({}, heights)).positions.filter((_, k) => k % 3 === 1)
      expect([Math.min(...ys), Math.max(...ys)]).toEqual([0, 8])
    })

    it('shares the vertices of the cut, three indices a triangle', () => {
      const { positions, indices } = fillBuffers(geometry())
      expect(positions.length / 3).toBeLessThan(indices.length)
    })

    it('lays a banded territory’s distances at every level, and its depth', () => {
      const fills = cutYearFills(
        [{ rings: [SQUARE], banded: true, groups: ['alone', 'alone'] }],
        GRID,
        BAND
      )
      const { bandKm, bandDepth } = fillBuffers(
        geometry({ fills, tintLevels: [[TINT], [TINT]], bandDepths: [1] })
      )
      expect(bandKm).toHaveLength(2)
      expect(bandKm[0]?.some((km) => km < 0)).toBe(true)
      expect(new Set(bandDepth)).toEqual(new Set([1]))
    })

    it('gives an unmeasured territory a distance deep inside, so it wears its colour whole', () => {
      const { bandKm } = fillBuffers(geometry())
      expect(new Set(bandKm[0])).toEqual(new Set([UNMEASURED_BAND_KM]))
    })
  })

  describe('managed errors', () => {
    it('leaves a territory unfilled at the deepest level out of every buffer', () => {
      const { positions, indices } = fillBuffers(geometry({ tintLevels: [[null]] }))
      expect([positions.length, indices.length]).toEqual([0, 0])
    })

    it('refuses no level of tints', () => {
      expect(() => fillBuffers(geometry({ tintLevels: [] }))).toThrow('no tint level given')
    })
  })

  describe('unmanaged errors', () => {
    // Review QUAL-001: a cut of another depth is a defect said, never a level laid with another level's distances.
    it('refuses a territory measured on fewer levels than the tints', () => {
      const fills = cutYearFills([{ rings: [SQUARE], banded: true }], GRID, BAND)
      expect(() =>
        fillBuffers(geometry({ fills, tintLevels: [[TINT], [TINT]], bandDepths: [1] }))
      ).toThrow('holds 1 levels for 2 levels of tints')
    })

    it('refuses a vassal cut without its distances', () => {
      expect(() => fillBuffers(geometry({ bandDepths: [2] }))).toThrow(
        "cut without its band's distances"
      )
    })

    it('carries a missing height as NaN, never a plausible one', () => {
      const ys = fillBuffers(geometry({}, new Float32Array(0))).positions.filter(
        (_, k) => k % 3 === 1
      )
      expect(ys.every((y) => Number.isNaN(y))).toBe(true)
    })
  })

  describe('edge cases', () => {
    it('lays nothing for no territory', () => {
      const { positions, tints } = fillBuffers(geometry({ fills: [], tintLevels: [[]] }))
      expect([positions.length, tints[0]?.length]).toEqual([0, 0])
    })
  })
})
