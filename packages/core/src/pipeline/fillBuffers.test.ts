import { describe, expect, it } from 'vitest'

import { BAND_STEPS_PER_KM, vertexPrint } from './bakedBands'
import { layFills } from './fillBuffers'
import { cutYearFills } from './vassalBands'

const SQUARE = [
  { u: 0.25, v: 0.25 },
  { u: 0.75, v: 0.25 },
  { u: 0.75, v: 0.75 },
  { u: 0.25, v: 0.75 },
]

/**
 * A request over a 4 × 4 grid, overridable.
 * @param over - what to change
 * @returns the request
 */
function request(
  over: Partial<Parameters<typeof layFills>[0]> = {}
): Parameters<typeof layFills>[0] {
  return {
    regions: [{ rings: [SQUARE] }],
    grid: { segX: 4, segY: 4 },
    tintLevels: [[{ r: 200, g: 40, b: 10 }]],
    bandDepths: [0],
    band: null,
    heights: new Float32Array(25).fill(2),
    worldWidth: 10,
    worldDepth: 10,
    ...over,
  }
}

// ATLAS-396: a year's fills cut, shared and laid in one go, for the worker.
/**
 * A request of two tint levels for a banded square, laid from a build's file whose every distance is one value a level
 * — values the cut could not measure, so a test fails if the request's file is dropped on the way to the cut (ATLAS-407).
 * @param steps - the distance at each level of the file, in steps
 * @returns the request
 */
function bakedRequest(steps: readonly number[]): Parameters<typeof layFills>[0] {
  const regions = [{ rings: [SQUARE], banded: true, groups: ['alone', 'alone'] }]
  const band = { bounds: { west: 0, east: 10, south: 40, north: 50 }, reachKm: 40 }
  const [cut] = cutYearFills(regions, { segX: 4, segY: 4 }, null)
  if (cut === undefined) throw new Error('test: the square was not cut')
  const count = cut.vertices.length / 2
  const bakedBands = {
    grid: { segX: 4, segY: 4 },
    polities: [{ count, print: vertexPrint(cut) }],
    levels: steps.map((step) => new Int8Array(count).fill(step)),
  }
  const tint = { r: 200, g: 40, b: 10 }
  return request({ regions, band, bakedBands, tintLevels: [[tint], [tint]] })
}

describe('layFills', () => {
  describe('happy path', () => {
    it('lays every vertex at the relief’s height, in world space, its polity’s tint on it', () => {
      const { positions, tints, indices } = layFills(request())
      const ys = positions.filter((_, k) => k % 3 === 1)
      expect(new Set(ys)).toEqual(new Set([2]))
      expect(Math.min(...positions.filter((_, k) => k % 3 === 0))).toBeCloseTo(-2.5, 6)
      expect(Array.from(tints[0]?.slice(0, 3) ?? [])).toEqual([200, 40, 10])
      expect(indices.length % 3).toBe(0)
    })
  })

  describe('variants', () => {
    it('reads one height a node, row by row from the north', () => {
      // The north half at 0, the south half at 8: the square straddles both.
      const heights = Float32Array.from({ length: 25 }, (_, node) => (node < 10 ? 0 : 8))
      const ys = layFills(request({ heights })).positions.filter((_, k) => k % 3 === 1)
      expect([Math.min(...ys), Math.max(...ys)]).toEqual([0, 8])
    })

    // ATLAS-407: on the built site the request carries the build's distances, laid rather than measured — values the cut
    // could not measure, so the test fails if the request's file is dropped on the way to the cut.
    it('lays the distances of the build’s file on a banded polity, not the ones the cut would measure', () => {
      const { bandKm } = layFills(bakedRequest([-100, -50]))
      expect(bandKm.map((level) => new Set(level))).toEqual([
        new Set([Math.fround(-100 / BAND_STEPS_PER_KM)]),
        new Set([Math.fround(-50 / BAND_STEPS_PER_KM)]),
      ])
    })

    it('shares the vertices of the cut, three indices a triangle', () => {
      const { positions, indices } = layFills(request())
      expect(positions.length / 3).toBeLessThan(indices.length)
    })
  })

  // ATLAS-638: the triangles sorted by tile, for the page to draw a tile as a run.
  describe('by tile', () => {
    it('comes as one run when no tile size is asked', () => {
      expect(layFills(request()).tileRanges).toBeUndefined()
    })

    it('sorts the triangles by tile and says each tile’s run, the same triangles in all', () => {
      const whole = layFills(request())
      const tiled = layFills(request({ tileCells: 2 }))
      const ranges = tiled.tileRanges ?? []

      expect(ranges.length).toBeGreaterThan(1)
      expect(ranges.reduce((sum, { count }) => sum + count, 0)).toBe(whole.indices.length)
      expect(Array.from(tiled.indices).sort((a, b) => a - b)).toEqual(
        Array.from(whole.indices).sort((a, b) => a - b)
      )
      expect(tiled.positions).toEqual(whole.positions)
    })

    it('refuses a tile size that counts nothing', () => {
      expect(() => layFills(request({ tileCells: 0 }))).toThrow(RangeError)
    })
  })

  describe('managed errors', () => {
    it('leaves a polity unfilled at the deepest level out of every buffer', () => {
      const { positions, indices } = layFills(request({ tintLevels: [[null]] }))
      expect([positions.length, indices.length]).toEqual([0, 0])
    })
  })

  describe('unmanaged errors', () => {
    // Review QUAL-001: a file of another depth is a defect said, never a level laid with another level's distances.
    it('refuses a polity measured on fewer levels than the tints', () => {
      expect(() => layFills(bakedRequest([-100]))).toThrow('holds 1 levels for 2 levels of tints')
    })

    it('carries a missing height as NaN, never a plausible one', () => {
      const ys = layFills(request({ heights: new Float32Array(0) })).positions.filter(
        (_, k) => k % 3 === 1
      )
      expect(ys.every((y) => Number.isNaN(y))).toBe(true)
    })
  })

  describe('edge cases', () => {
    it('lays nothing for no polity', () => {
      const { positions, tints } = layFills(request({ regions: [], tintLevels: [[]] }))
      expect([positions.length, tints[0]?.length]).toEqual([0, 0])
    })
  })
})
