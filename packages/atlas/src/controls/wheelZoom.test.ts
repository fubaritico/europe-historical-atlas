import { describe, expect, it } from 'vitest'

import { WHEEL_ZOOM_MAX_STEP, WHEEL_ZOOM_PER_PX, wheelPixels, wheelZoomStep } from './wheelZoom'

// ATLAS-649, the dev, 2026-12-06: a notch hardly zoomed on a PC, a Mac's wheel zoomed far more.

/** `WheelEvent`'s delta modes. */
const PIXEL = 0
const LINE = 1
const PAGE = 2

describe('wheelZoom', () => {
  describe('happy path', () => {
    it('zooms a tenth of the run for a notch of Chrome on Windows, in when scrolled up', () => {
      expect(wheelZoomStep(-100, PIXEL)).toBeCloseTo(0.1)
      expect(wheelZoomStep(100, PIXEL)).toBeCloseTo(-0.1)
    })
  })

  describe('variants', () => {
    it('zooms a Firefox notch, three lines, as a Chrome notch', () => {
      expect(wheelZoomStep(-3, LINE)).toBeCloseTo(wheelZoomStep(-100, PIXEL))
    })

    // Mutation: one step an event, as before, would zoom a Mac's gesture far more than a PC's notch.
    it('zooms a gesture of many small events as much as one event of the same distance', () => {
      let small = 0
      for (let i = 0; i < 20; i++) small += wheelZoomStep(-5, PIXEL)
      expect(small).toBeCloseTo(wheelZoomStep(-100, PIXEL))
    })

    it('reads the pixels of each unit', () => {
      expect([wheelPixels(10, PIXEL), wheelPixels(3, LINE), wheelPixels(1, PAGE)]).toEqual([
        10, 100, 800,
      ])
    })
  })

  // L3: N/A — nothing to refuse, every delta is a distance. L4: N/A — the browser gives numbers.

  describe('edge cases', () => {
    it('never zooms more than a notch at once, a page or a wheel spun hard', () => {
      expect(wheelZoomStep(-1, PAGE)).toBe(WHEEL_ZOOM_MAX_STEP)
      expect(wheelZoomStep(5000, PIXEL)).toBe(-WHEEL_ZOOM_MAX_STEP)
    })

    it('zooms nothing for no scroll, and a hair for a hair', () => {
      expect(wheelZoomStep(0, PIXEL)).toBeCloseTo(0)
      expect(wheelZoomStep(-1, PIXEL)).toBeCloseTo(WHEEL_ZOOM_PER_PX)
    })
  })
})
