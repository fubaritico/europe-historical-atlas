import { describe, expect, it } from 'vitest'

import { settledOpacity } from './settledOpacity'

// The dev, 2026-12-08: an opacity typed in percent, « contraint 0-100 ».
describe('settledOpacity', () => {
  describe('happy path', () => {
    it('reads a whole percent as an opacity from 0 to 1', () => {
      expect(settledOpacity('60')).toEqual({ opacity: 0.6, clampedTo: null })
    })
  })

  describe('variants', () => {
    it.each([
      ['0', 0],
      ['100', 1],
      ['33.4', 0.33],
    ])('reads %s as %d, rounded to a whole percent, said nowhere', (typed, opacity) => {
      expect(settledOpacity(typed)).toEqual({ opacity, clampedTo: null })
    })
  })

  describe('managed errors', () => {
    it.each([
      ['-5', 0, 0],
      ['101', 1, 100],
    ])('brings %s inside 0–100 and reports the percent kept', (typed, opacity, clampedTo) => {
      expect(settledOpacity(typed)).toEqual({ opacity, clampedTo })
    })
  })

  describe('unmanaged errors', () => {
    it.each(['abc', 'Infinity'])('lays nothing for %s, which is no number', (typed) => {
      expect(settledOpacity(typed).opacity).toBeUndefined()
    })
  })

  describe('edge cases', () => {
    it.each(['', '   '])('gives the opacity back to the rule for an empty field', (typed) => {
      expect(settledOpacity(typed)).toEqual({ opacity: null, clampedTo: null })
    })
  })
})
