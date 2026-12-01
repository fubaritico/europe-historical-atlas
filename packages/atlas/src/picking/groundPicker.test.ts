import { PerspectiveCamera } from 'three'
import { describe, expect, it } from 'vitest'

import { createGroundPicker } from './groundPicker'

import type { Ground } from './groundPicker'

/** A plain at height 1, 20 units across, its grid running −10 to 10 on both axes. */
const PLAIN: Ground = {
  surface: {
    heightAt: (x, z) => (Math.abs(x) > 10 || Math.abs(z) > 10 ? null : 1),
    ceiling: 2,
    floor: 0,
  },
  toGrid: (x, z) => ({ u: x / 20 + 0.5, v: z / 20 + 0.5 }),
}

/** A square screen of 100 × 100 pixels at the viewport's corner. */
const RECT = { left: 0, top: 0, width: 100, height: 100 }

/**
 * A camera above a point, looking straight down.
 * @param x - the point's east
 * @param z - its south
 * @returns the camera
 */
function above(x: number, z: number): PerspectiveCamera {
  const camera = new PerspectiveCamera(50, 1, 0.1, 100)
  camera.position.set(x, 10, z)
  camera.lookAt(x, 0, z)
  camera.updateMatrixWorld()
  return camera
}

describe('createGroundPicker', () => {
  describe('happy path', () => {
    it('takes the middle of the screen to the grid point under the camera', () => {
      const pick = createGroundPicker({ camera: above(4, -2), ground: () => PLAIN })
      const point = pick(50, 50, RECT)
      expect(point?.u).toBeCloseTo(0.7, 3)
      expect(point?.v).toBeCloseTo(0.4, 3)
    })
  })

  // L2: the walk's variants are `terrainRay`'s; here only the way from the screen to it and back.

  describe('managed errors', () => {
    it('has no point before the relief is built', () => {
      expect(
        createGroundPicker({ camera: above(0, 0), ground: () => null })(50, 50, RECT)
      ).toBeNull()
    })

    it('has no point off the map', () => {
      expect(
        createGroundPicker({ camera: above(30, 0), ground: () => PLAIN })(50, 50, RECT)
      ).toBeNull()
    })
  })

  // L4: N/A — no value from outside but the camera and the ground handed in.

  describe('edge cases', () => {
    it('has no point on an element with no surface', () => {
      const pick = createGroundPicker({ camera: above(0, 0), ground: () => PLAIN })
      expect(pick(50, 50, { ...RECT, width: 0 })).toBeNull()
    })
  })
})
