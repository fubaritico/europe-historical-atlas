import { afterEach, describe, expect, it, vi } from 'vitest'

import { inkToPicker, pickerToInk, weightKey } from './borderInk'

afterEach(() => {
  vi.restoreAllMocks()
})

describe('borderInk', () => {
  describe('happy path', () => {
    it('carries an ink to the picker and back unchanged', () => {
      expect(pickerToInk(inkToPicker('#aa2200'))).toBe('#aa2200')
    })

    it('names each offered weight by its word', () => {
      expect([0.5, 1, 1.5, 2].map(weightKey)).toEqual(['thin', 'normal', 'heavy', 'veryHeavy'])
    })
  })

  describe('variants', () => {
    it('reads the rule’s ink and weight as automatic', () => {
      expect(inkToPicker(null)).toBeNull()
      expect(pickerToInk(null)).toBeNull()
      expect(weightKey(null)).toBe('auto')
    })

    it('writes a picked ink opaque, whatever alpha the picker held', () => {
      const picked = inkToPicker('#aa2200')
      expect(picked && pickerToInk({ ...picked, a: 0.3 })).toBe('#aa2200')
    })
  })

  describe('managed errors', () => {
    it('says an ink that is no hex, and shows it as automatic', () => {
      const error = vi.spyOn(console, 'error').mockImplementation(() => undefined)
      expect(inkToPicker('rouge')).toBeNull()
      expect(error).toHaveBeenCalledWith(expect.stringContaining('rouge'))
    })
  })

  // L4: N/A — pure conversions over values the year's reader validated.

  describe('edge cases', () => {
    it('words a weight no button offers by its number, written by hand in the file', () => {
      expect(weightKey(1.25)).toBe('1.25')
    })
  })
})
