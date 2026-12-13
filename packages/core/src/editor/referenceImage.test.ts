import { describe, expect, it } from 'vitest'

import {
  DEFAULT_IMAGE_OPACITY,
  clampImageOpacity,
  imageAffine,
  imageIdAt,
  placeReferenceImage,
  withImageLocked,
  withImageOpacity,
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

  describe('withImageOpacity', () => {
    const a = placeReferenceImage('a', 'a.png', { width: 10, height: 10 }, [0, 0], 1)
    const b = placeReferenceImage('b', 'b.png', { width: 10, height: 10 }, [0, 0], 1)

    it('changes one image and keeps the others as they are', () => {
      const next = withImageOpacity([a, b], 'a', 40)
      expect(next?.map((image) => image.opacity)).toEqual([40, 100])
      expect(next?.[1]).toBe(b)
    })

    it('brings an opacity into 0–100', () => {
      expect(withImageOpacity([a], 'a', 250)?.[0]?.opacity).toBe(100)
    })

    it('answers null for an id nobody holds', () => {
      expect(withImageOpacity([a], 'zz', 40)).toBeNull()
    })

    it('answers null for an opacity that is not a number', () => {
      expect(withImageOpacity([a], 'a', Number.NaN)).toBeNull()
    })

    it('does not touch the list it was given', () => {
      withImageOpacity([a], 'a', 10)
      expect(a.opacity).toBe(100)
    })
  })

  describe('imageIdAt', () => {
    const under = placeReferenceImage('under', 'u.png', { width: 100, height: 100 }, [50, 50], 1)
    const over = placeReferenceImage('over', 'o.png', { width: 40, height: 40 }, [50, 50], 1)

    it('answers the image whose corners enclose the point', () => {
      expect(imageIdAt([under], [10, 10])).toBe('under')
    })

    it('answers the one laid over the others when several enclose it', () => {
      expect(imageIdAt([under, over], [50, 50])).toBe('over')
      expect(imageIdAt([under, over], [5, 5])).toBe('under')
    })

    it('goes through a locked image, and a hidden one, to the image under it (CARTO-708)', () => {
      expect(imageIdAt([under, { ...over, locked: true }], [50, 50])).toBe('under')
      expect(imageIdAt([under, { ...over, hidden: true }], [50, 50])).toBe('under')
      expect(imageIdAt([{ ...under, locked: true }], [10, 10])).toBeNull()
    })

    it('answers null off every image', () => {
      expect(imageIdAt([under, over], [500, 500])).toBeNull()
    })

    it('answers null with no image', () => {
      expect(imageIdAt([], [1, 1])).toBeNull()
    })

    it('follows a turned image, not its bounding box', () => {
      const diamond = {
        ...under,
        corners: [
          [50, 0],
          [100, 50],
          [50, 100],
          [0, 50],
        ] as const,
      }
      expect(imageIdAt([diamond], [50, 50])).toBe('under')
      expect(imageIdAt([diamond], [5, 5])).toBeNull()
    })
  })

  describe('withImageLocked (CARTO-708)', () => {
    const a = placeReferenceImage('a', 'a.png', { width: 10, height: 10 }, [0, 0], 1)

    it('locks an image, then unlocks it, the others left as they are', () => {
      const b = placeReferenceImage('b', 'b.png', { width: 10, height: 10 }, [0, 0], 1)
      const locked = withImageLocked([a, b], 'a', true)

      expect(locked?.[0]?.locked).toBe(true)
      expect(locked?.[1]).toBe(b)
      expect(withImageLocked(locked ?? [], 'a', false)?.[0]?.locked).toBeUndefined()
    })

    it('answers null for an unknown id, or an image already so', () => {
      expect(withImageLocked([a], 'zz', true)).toBeNull()
      expect(withImageLocked([a], 'a', false)).toBeNull()
      expect(withImageLocked([{ ...a, locked: true }], 'a', true)).toBeNull()
    })
  })
})
