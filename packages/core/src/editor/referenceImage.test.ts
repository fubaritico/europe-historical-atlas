import { describe, expect, it } from 'vitest'

import {
  DEFAULT_IMAGE_OPACITY,
  clampImageOpacity,
  imageAffine,
  placeReferenceImage,
} from './referenceImage'

import type { ImagePoint } from './referenceImage'

const identity = (point: ImagePoint): ImagePoint => point

describe('reference image', () => {
  describe('placeReferenceImage', () => {
    it('lays a rectangle at the file’s size over the screen, centred', () => {
      const image = placeReferenceImage(
        'i1',
        'plate.png',
        { width: 400, height: 200 },
        [500, 300],
        2
      )
      expect(image.corners).toEqual([
        [400, 250],
        [600, 250],
        [600, 350],
        [400, 350],
      ])
      expect(image.opacity).toBe(DEFAULT_IMAGE_OPACITY)
      expect(image.natural).toEqual({ width: 400, height: 200 })
    })

    it('refuses a view that is not framed yet', () => {
      expect(() =>
        placeReferenceImage('i1', 'p.png', { width: 10, height: 10 }, [0, 0], 0)
      ).toThrow(/Cannot place the image "p.png"/)
    })

    it('refuses an empty file', () => {
      expect(() => placeReferenceImage('i1', 'p.png', { width: 0, height: 10 }, [0, 0], 1)).toThrow(
        /Cannot place/
      )
    })
  })

  describe('imageAffine', () => {
    it('carries a file pixel to its place for a plain rectangle', () => {
      const image = placeReferenceImage('i1', 'p.png', { width: 100, height: 50 }, [100, 100], 1)
      const [a, b, c, d, e, f] = imageAffine(image, identity)
      // The file's top-left is the first corner, its bottom-right the third.
      expect([a * 0 + c * 0 + e, b * 0 + d * 0 + f]).toEqual([50, 75])
      expect([a * 100 + c * 50 + e, b * 100 + d * 50 + f]).toEqual([150, 125])
    })

    it('follows the projection it is given', () => {
      const image = placeReferenceImage('i1', 'p.png', { width: 100, height: 50 }, [0, 0], 1)
      const [a, , , d] = imageAffine(image, ([x, y]) => [x * 3, y * 3])
      expect([a, d]).toEqual([3, 3])
    })

    it('carries a turned image', () => {
      const image = {
        ...placeReferenceImage('i1', 'p.png', { width: 10, height: 10 }, [0, 0], 1),
        corners: [
          [10, 0],
          [10, 10],
          [0, 10],
          [0, 0],
        ] as const,
      }
      const [a, b, c, d, e, f] = imageAffine(image, identity)
      // A quarter turn: the file's x runs down the screen, its y runs left.
      expect([a, b, c, d, e, f]).toEqual([0, 1, -1, 0, 10, 0])
    })
  })

  describe('clampImageOpacity', () => {
    it('keeps a value in range', () => {
      expect(clampImageOpacity(40)).toBe(40)
    })

    it('brings a value into 0–100', () => {
      expect(clampImageOpacity(140)).toBe(100)
      expect(clampImageOpacity(-3)).toBe(0)
    })

    it('answers null for a value that is not a number', () => {
      expect(clampImageOpacity(Number.NaN)).toBeNull()
    })
  })
})
