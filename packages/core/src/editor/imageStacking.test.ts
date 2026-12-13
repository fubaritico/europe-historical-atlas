import { describe, expect, it } from 'vitest'

import { imageMoves, withImageMoved } from './imageStacking'
import { placeReferenceImage } from './referenceImage'

import type { ReferenceImage } from './referenceImage'

/**
 * An image of a given id.
 * @param id - its id
 * @returns the image
 */
function plate(id: string): ReferenceImage {
  return placeReferenceImage(id, `${id}.png`, { width: 10, height: 10 }, [0, 0], 1)
}

/**
 * The ids of a list, back to front.
 * @param images - the images
 * @returns their ids
 */
function ids(images: readonly ReferenceImage[] | null): string[] | null {
  return images === null ? null : images.map((image) => image.id)
}

const ABC = [plate('a'), plate('b'), plate('c')]

describe('imageStacking', () => {
  describe('happy path', () => {
    it('brings an image to the front, and sends one to the back', () => {
      expect(ids(withImageMoved(ABC, 'a', 'front'))).toEqual(['b', 'c', 'a'])
      expect(ids(withImageMoved(ABC, 'c', 'back'))).toEqual(['c', 'a', 'b'])
    })
  })

  describe('variants', () => {
    it('moves one step forward or backward', () => {
      expect(ids(withImageMoved(ABC, 'a', 'forward'))).toEqual(['b', 'a', 'c'])
      expect(ids(withImageMoved(ABC, 'c', 'backward'))).toEqual(['a', 'c', 'b'])
    })

    it('enables only the moves that change something', () => {
      expect(imageMoves(ABC, 'c')).toEqual({
        front: false,
        forward: false,
        backward: true,
        back: true,
      })
      expect(imageMoves(ABC, 'b')).toEqual({
        front: true,
        forward: true,
        backward: true,
        back: true,
      })
    })
  })

  describe('managed errors', () => {
    it('refuses a move that changes nothing, and an unknown image', () => {
      expect(withImageMoved(ABC, 'c', 'front')).toBeNull()
      expect(withImageMoved(ABC, 'zz', 'back')).toBeNull()
      expect(imageMoves(ABC, 'zz')).toEqual({
        front: false,
        forward: false,
        backward: false,
        back: false,
      })
    })
  })

  // L4: N/A — pure arithmetic over a list, nothing async nor any input that is not typed.

  describe('edge cases', () => {
    it('leaves the hidden original of a merge in its slot, and steps over it', () => {
      const withHidden = [plate('a'), { ...plate('h'), hidden: true as const }, plate('b')]

      expect(ids(withImageMoved(withHidden, 'a', 'forward'))).toEqual(['b', 'h', 'a'])
      expect(imageMoves(withHidden, 'h')).toEqual({
        front: false,
        forward: false,
        backward: false,
        back: false,
      })
    })

    it('has nothing to move for a single image', () => {
      expect(imageMoves([plate('a')], 'a')).toEqual({
        front: false,
        forward: false,
        backward: false,
        back: false,
      })
    })
  })
})
