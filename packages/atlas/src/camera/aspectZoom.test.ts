import { PerspectiveCamera } from 'three'
import { describe, expect, it } from 'vitest'

import { MAX_VIEW_ASPECT, zoomForAspect } from './aspectZoom'

/**
 * The tangent of half the horizontal field of view a camera shows.
 * @param camera - the camera, its projection updated
 * @returns `tan(hfov / 2)`
 */
function halfWidthTangent(camera: PerspectiveCamera): number {
  return Math.tan((camera.getEffectiveFOV() * Math.PI) / 360) * camera.aspect
}

/**
 * A camera at a window's proportion, zoomed by the rule.
 * @param aspect - the window's width over its height
 * @returns the camera
 */
function cameraAt(aspect: number): PerspectiveCamera {
  const camera = new PerspectiveCamera(35, aspect, 0.1, 100)
  camera.zoom = zoomForAspect(aspect, MAX_VIEW_ASPECT)
  camera.updateProjectionMatrix()
  return camera
}

describe('zoomForAspect', () => {
  describe('happy path', () => {
    it('leaves a 16:9 window as it is', () => {
      expect(zoomForAspect(16 / 9, MAX_VIEW_ASPECT)).toBe(1)
    })

    it('shows a 1980 × 500 window the same width of map as the widest view', () => {
      expect(halfWidthTangent(cameraAt(1980 / 500))).toBeCloseTo(halfWidthTangent(cameraAt(2)), 10)
    })
  })

  describe('variants', () => {
    it.each([21 / 9, 32 / 9, 4])('holds an ultra-wide screen (%f) at the widest view', (aspect) => {
      expect(halfWidthTangent(cameraAt(aspect))).toBeCloseTo(halfWidthTangent(cameraAt(2)), 10)
    })

    it('leaves the camera’s own fov alone, which the dev panel and the saved view write', () => {
      expect(cameraAt(4).fov).toBe(35)
    })
  })

  // L3: N/A — nothing refused: a proportion gives a zoom.
  // L4: N/A — a number from the window's size.

  describe('edge cases', () => {
    it('starts narrowing exactly past the widest view, not at it', () => {
      expect(zoomForAspect(MAX_VIEW_ASPECT, MAX_VIEW_ASPECT)).toBe(1)
      expect(zoomForAspect(2.5, MAX_VIEW_ASPECT)).toBe(1.25)
    })

    it('leaves a tall window — a phone upright — as it is', () => {
      expect(zoomForAspect(390 / 844, MAX_VIEW_ASPECT)).toBe(1)
    })
  })
})
