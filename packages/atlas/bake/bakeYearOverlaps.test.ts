// @vitest-environment node
import { describe, expect, it } from 'vitest'

import { AUTHORED_FILES } from '../src/loading/testing/yearFixtures'

import { bakeYearOverlaps } from './bakeYearOverlaps'

/**
 * The fixture's year with its registry touched — what a retouch of the map does to the key its overlaps are kept under.
 * @param touch - what tells this retouch from the others
 * @returns the year
 */
function retouched(touch: number): typeof AUTHORED_FILES {
  const registry = { ...AUTHORED_FILES.registry, touch }
  return { ...AUTHORED_FILES, registry }
}

describe('bakeYearOverlaps', () => {
  describe('happy path', () => {
    it('computes a year’s overlaps once, the same answer handed to every step that asks', () => {
      expect(bakeYearOverlaps(AUTHORED_FILES)).toBe(bakeYearOverlaps(AUTHORED_FILES))
    })
  })

  describe('variants', () => {
    it('computes again for a year whose files changed', () => {
      const first = bakeYearOverlaps(AUTHORED_FILES)
      expect(bakeYearOverlaps(retouched(1))).not.toBe(first)
      expect(bakeYearOverlaps(retouched(1)).key).not.toBe(first.key)
    })
  })

  // L3, L4: N/A — a year that does not read throws as the overlaps' computation throws; nothing is kept for it.

  describe('edge cases', () => {
    it('keeps a year computed long ago no longer than a build’s worth of years', () => {
      const first = bakeYearOverlaps(AUTHORED_FILES)
      for (let touch = 10; touch < 19; touch++) bakeYearOverlaps(retouched(touch))
      expect(bakeYearOverlaps(AUTHORED_FILES)).not.toBe(first)
    })
  })
})
