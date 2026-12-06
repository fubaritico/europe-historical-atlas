import { describe, expect, it } from 'vitest'

import {
  PINCH_MAX_SCALE,
  anchorShift,
  spreadOf,
  trackpadScale,
  zoomForDistance,
  zoomScaled,
} from './pinchZoom'

// ATLAS-649, the dev, 2026-12-06: spreading two fingers zoomed the page, not the map.

/** A camera run from 10 (the whole sheet) to 2 (the closest). */
const RUN = { minDistance: 2, maxDistance: 10 }

describe('pinchZoom', () => {
  describe('happy path', () => {
    it('brings the camera twice nearer for fingers spread twice as far', () => {
      // Zoom 0 stands at 10; twice nearer is 5, a zoom of 5/8.
      expect(zoomScaled(RUN, 0, 2)).toBeCloseTo(5 / 8)
      expect(zoomScaled(RUN, 5 / 8, 0.5)).toBeCloseTo(0)
    })

    it('measures two fingers: their distance and the point between them', () => {
      expect(spreadOf({ x: 0, y: 0 }, { x: 30, y: 40 })).toEqual({ distance: 50, x: 15, y: 20 })
    })
  })

  describe('variants', () => {
    it('reads a trackpad’s pinch: spread zooms in, closed zooms out, none keeps', () => {
      expect(trackpadScale(-100)).toBeCloseTo(Math.E)
      expect(trackpadScale(100)).toBeCloseTo(1 / Math.E)
      expect(trackpadScale(0)).toBe(1)
    })

    // The ground under the point stays under it: zoomed in, the target moves towards the point.
    it('moves the target towards a point to the right as the view zooms in on it', () => {
      expect(anchorShift(100, -50, 0.02, 0.01)).toEqual({ x: 1, z: -0.5 })
      expect(anchorShift(0, 0, 0.02, 0.01)).toEqual({ x: 0, z: 0 })
    })

    it('reads the zoom of a distance, the inverse of the run', () => {
      expect([zoomForDistance(RUN, 10), zoomForDistance(RUN, 6), zoomForDistance(RUN, 2)]).toEqual([
        0, 0.5, 1,
      ])
    })
  })

  // L3, L4: N/A — pure arithmetic over numbers the browser gives.

  describe('edge cases', () => {
    it('never zooms past either end of the run', () => {
      expect(zoomScaled(RUN, 1, 2)).toBe(1)
      expect(zoomScaled(RUN, 0, 0.5)).toBe(0)
      expect(zoomForDistance(RUN, 50)).toBe(0)
    })

    // A ctrl-wheel of a notched mouse is a large delta: one event never scales by more than the cap.
    it('scales by at most the cap at once, either way', () => {
      expect(zoomScaled(RUN, 0, 100)).toBeCloseTo(zoomScaled(RUN, 0, PINCH_MAX_SCALE))
      expect(zoomScaled(RUN, 1, 0.001)).toBeCloseTo(zoomScaled(RUN, 1, 1 / PINCH_MAX_SCALE))
    })
  })
})
