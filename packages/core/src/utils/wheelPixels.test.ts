import { describe, expect, it } from 'vitest'

import { WHEEL_LINE_PX, WHEEL_PAGE_PX, wheelPixels } from './wheelPixels'

// ATLAS-649: one reading of the wheel's units for the atlas and the Cartographer.

describe('wheelPixels', () => {
  it('keeps pixels as they are', () => {
    expect(wheelPixels(-100, 0)).toBe(-100)
  })

  it('reads a Firefox notch, three lines, as a Chrome notch of 100 px', () => {
    expect(wheelPixels(3, 1)).toBeCloseTo(100)
    expect(WHEEL_LINE_PX * 3).toBeCloseTo(100)
  })

  it('reads a page as eight notches', () => {
    expect(wheelPixels(-1, 2)).toBe(-WHEEL_PAGE_PX)
  })

  // L3, L4: N/A — the browser gives numbers. L5: a mode the specification does not name is read as pixels.
  it('reads an unknown mode as pixels, and nothing as nothing', () => {
    expect([wheelPixels(7, 9), wheelPixels(0, 1)]).toEqual([7, 0])
  })
})
