import { describe, expect, it } from 'vitest'

import { pointerFraction } from './pointerFraction'

describe('pointerFraction', () => {
  describe('happy path', () => {
    it('reads the pointer along the box', () => {
      expect(pointerFraction(150, { left: 100, width: 200 })).toBe(0.25)
    })
  })

  describe('variants', () => {
    it('reads the two edges', () => {
      expect(pointerFraction(100, { left: 100, width: 200 })).toBe(0)
      expect(pointerFraction(300, { left: 100, width: 200 })).toBe(1)
    })
  })

  describe('managed errors', () => {
    it('reads no place on a box of no width', () => {
      expect(pointerFraction(150, { left: 100, width: 0 })).toBeNull()
    })
  })

  describe('unmanaged errors', () => {
    it('reads no place on a box whose width is not a number', () => {
      expect(pointerFraction(150, { left: 100, width: Number.NaN })).toBeNull()
    })
  })

  describe('edge cases', () => {
    it('holds a pointer past either edge at that edge', () => {
      expect(pointerFraction(20, { left: 100, width: 200 })).toBe(0)
      expect(pointerFraction(900, { left: 100, width: 200 })).toBe(1)
    })
  })
})
