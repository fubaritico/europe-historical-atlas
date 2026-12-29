import { Euler, Quaternion, Vector3 } from 'three'
import { describe, expect, it } from 'vitest'

import { REACH_GONE, lookedAt, reachOpacity } from './nameReach'

import type { CameraPose } from '../events/markers'

/**
 * A camera above the origin's south, tilted down toward it.
 * @param pitchDeg - how far it looks down, in degrees
 * @returns its pose
 */
function camera(pitchDeg: number): CameraPose {
  const pitch = (pitchDeg * Math.PI) / 180
  return {
    position: new Vector3(0, Math.sin(pitch), Math.cos(pitch)),
    quaternion: new Quaternion().setFromEuler(new Euler(-pitch, 0, 0)),
  }
}

describe('lookedAt', () => {
  describe('happy path', () => {
    it('finds where the camera’s axis meets the ground, and how far it is', () => {
      const looked = lookedAt(camera(45))

      expect(looked?.x).toBeCloseTo(0)
      expect(looked?.z).toBeCloseTo(0)
      expect(looked?.distance).toBeCloseTo(1)
    })
  })

  describe('variants', () => {
    it('finds the same point from straight above', () => {
      expect(lookedAt(camera(90))?.z).toBeCloseTo(0)
    })
  })

  describe('managed errors', () => {
    it('meets no ground when the camera looks level', () => {
      expect(lookedAt(camera(0))).toBeNull()
    })
  })

  // L4: N/A — pure arithmetic.

  describe('edge cases', () => {
    it('meets no ground when the camera looks up', () => {
      expect(lookedAt(camera(-10))).toBeNull()
    })
  })
})

describe('reachOpacity', () => {
  /** A camera one unit up, looking at the origin: one unit away. */
  const eye = new Vector3(0, 1, 0)
  const looked = { x: 0, z: 0, distance: 1 }
  /** A reach of 1.3 times the camera's distance to the point it looks at. */
  const SHARE = 1.3
  /**
   * How much shows of a city standing on the ground so many reaches from the camera.
   * @param reaches - its distance, in reaches
   * @returns its opacity
   */
  const at = (reaches: number): number =>
    reachOpacity(new Vector3(Math.sqrt((reaches * SHARE) ** 2 - 1), 0, 0), eye, looked, SHARE)

  describe('happy path', () => {
    // The dev, 2026-12-29: « une transparence progressive », from where the names stopped showing.
    it('shows a city whole up to the reach, then less and less, and none where it is gone', () => {
      expect(at(0.9)).toBe(1)
      expect(at(1)).toBeCloseTo(1)
      expect(at((1 + REACH_GONE) / 2)).toBeCloseTo(0.5)
      expect(at(REACH_GONE)).toBeCloseTo(0)
      expect(at(3)).toBe(0)
    })
  })

  describe('variants', () => {
    it('keeps a city under the camera however far it is from the centre of the screen on the ground', () => {
      // A circle around the centre cut these: nearer the camera than the centre itself.
      const camera = new Vector3(0, 1, 3)
      const centre = { x: 0, z: 0, distance: Math.hypot(1, 3) }
      expect(reachOpacity(new Vector3(0, 0, 2.5), camera, centre, SHARE)).toBe(1)
    })
  })

  // L3, L4: N/A — pure arithmetic.

  describe('edge cases', () => {
    it('shows every city whole at a level that sets no reach', () => {
      const far = new Vector3(1000, 0, 0)
      expect(reachOpacity(far, eye, looked, Number.POSITIVE_INFINITY)).toBe(1)
    })
  })
})
