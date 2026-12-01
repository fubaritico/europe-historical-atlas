import { describe, expect, it } from 'vitest'

import { rayOnTerrain } from './terrainRay'

import type { TerrainSurface } from './terrainRay'

/** A flat plain at height 1 over a map from −10 to 10 on both axes. */
const PLAIN: TerrainSurface = {
  heightAt: (x, z) => (Math.abs(x) > 10 || Math.abs(z) > 10 ? null : 1),
  ceiling: 3,
  floor: 0,
}

/** The plain with a ridge 2 high running north–south along x = 0, one unit wide. */
const RIDGE: TerrainSurface = {
  ...PLAIN,
  heightAt: (x, z) => (Math.abs(x) > 10 || Math.abs(z) > 10 ? null : Math.abs(x) < 0.5 ? 3 : 1),
}

describe('rayOnTerrain', () => {
  describe('happy path', () => {
    it('meets a plain straight below the camera', () => {
      const hit = rayOnTerrain([2, 10, 3], [0, -1, 0], PLAIN)
      expect(hit?.[0]).toBeCloseTo(2, 6)
      expect(hit?.[1]).toBe(1)
      expect(hit?.[2]).toBeCloseTo(3, 6)
    })

    it('meets a plain under a slanting ray where the ray crosses its height', () => {
      // From (0, 10, 0) down at 45° toward +x: the plain at height 1 is met at x = 9.
      const hit = rayOnTerrain([0, 10, 0], [1, -1, 0], PLAIN)
      expect(hit?.[0]).toBeCloseTo(9, 3)
    })
  })

  describe('variants', () => {
    it('meets the near side of a ridge, not the plain behind it', () => {
      // From the west, low: at the ridge's face (x = −0.5) the ray is at 2.85, under its top of 3 — it is met there,
      // before the plain beyond.
      const hit = rayOnTerrain([-5, 3.3, 0], [1, -0.1, 0], RIDGE)
      expect(hit?.[0]).toBeCloseTo(-0.5, 2)
      expect(hit?.[1]).toBe(3)
    })

    it('starts from the camera when the camera is under the ceiling', () => {
      const hit = rayOnTerrain([0, 2, 0], [1, -0.5, 0], PLAIN)
      expect(hit?.[0]).toBeCloseTo(2, 3)
    })

    it('takes a direction of any length', () => {
      const unit = rayOnTerrain([0, 10, 0], [1, -1, 0], PLAIN)
      const long = rayOnTerrain([0, 10, 0], [7, -7, 0], PLAIN)
      expect(long?.[0]).toBeCloseTo(unit?.[0] ?? Number.NaN, 3)
    })
  })

  describe('managed errors', () => {
    it('meets nothing when the ray rises', () => {
      expect(rayOnTerrain([0, 10, 0], [1, 0.1, 0], PLAIN)).toBeNull()
    })

    it('meets nothing on a level ray', () => {
      expect(rayOnTerrain([0, 10, 0], [1, 0, 0], PLAIN)).toBeNull()
    })

    it('meets nothing when the ray reaches the sea off the map', () => {
      expect(rayOnTerrain([0, 10, 0], [5, -1, 0], PLAIN)).toBeNull()
    })
  })

  describe('edge cases', () => {
    it('meets nothing from a camera under the floor', () => {
      expect(rayOnTerrain([0, -1, 0], [0, -1, 0], PLAIN)).toBeNull()
    })

    // The dev, 2026-12-01: a pointer over the water raised no banner — 81 rays of 2 000 slanting at random over a sea
    // at its level went through it, the rounding leaving them a hair above it at the walk's end.
    it('meets the sea at its level under any slanting ray, whatever the rounding', () => {
      const sea: TerrainSurface = { heightAt: () => 0, ceiling: 0.3, floor: 0 }
      const rays: [number, number, number][] = [
        [0.37, -0.41, -0.83],
        [-0.29, -1.13, -0.07],
        [0.11, -0.33, -0.97],
      ]
      for (let k = 0; k < 400; k++) {
        const origin: [number, number, number] = [
          (k % 7) * 0.31 - 1,
          1 + (k % 11) * 0.43,
          3 + (k % 5) * 0.7,
        ]
        for (const direction of rays) expect(rayOnTerrain(origin, direction, sea)?.[1]).toBe(0)
      }
    })

    it('meets the map coming in from off its edge', () => {
      // From x = −20, off the map, down toward it: the first readings have no surface, the plain is met at x = 0.
      const hit = rayOnTerrain([-20, 3, 0], [10, -1, 0], PLAIN)
      expect(hit?.[0]).toBeCloseTo(0, 2)
    })
  })
})
