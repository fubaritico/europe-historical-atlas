import { describe, expect, it } from 'vitest'

import { viewCentre } from './viewCentre'
import { UNFRAMED } from './viewport'

describe('viewCentre', () => {
  describe('happy path', () => {
    it('is the backdrop point under the middle of the canvas', () => {
      // Middle (400, 300); (400 − (−100)) / 2 and (300 − (−60)) / 2.
      expect(
        viewCentre({ scale: 2, originX: -100, originY: -60 }, { width: 800, height: 600 })
      ).toEqual([250, 180])
    })
  })

  describe('managed errors', () => {
    it('is null while the view is not framed', () => {
      expect(viewCentre(UNFRAMED, { width: 800, height: 600 })).toBeNull()
    })

    it('is null while the canvas has no size', () => {
      expect(viewCentre({ scale: 1, originX: 0, originY: 0 }, { width: 0, height: 600 })).toBeNull()
    })
  })

  describe('edge cases', () => {
    it('follows a pan: the same canvas over another part of the backdrop', () => {
      const size = { width: 100, height: 100 }
      const before = viewCentre({ scale: 1, originX: 0, originY: 0 }, size)
      const after = viewCentre({ scale: 1, originX: -30, originY: 0 }, size)

      expect(after?.[0]).toBe((before?.[0] ?? 0) + 30)
    })
  })
})
