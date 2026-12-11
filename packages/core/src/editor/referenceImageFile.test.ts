import { describe, expect, it } from 'vitest'

import { placeReferenceImage } from './referenceImage'
import {
  imageOfStored,
  isImageId,
  isImageMime,
  manifestOf,
  readImagesManifest,
} from './referenceImageFile'

const image = placeReferenceImage('a-1', 'plate.png', { width: 100, height: 50 }, [10, 20], 1)

describe('reference image file', () => {
  describe('happy path', () => {
    it('writes a manifest that reads back as the same images', () => {
      const written = manifestOf([image], () => 'image/png')
      const read = readImagesManifest(JSON.parse(JSON.stringify(written)))

      expect(read.ok).toBe(true)
      if (read.ok) expect(read.manifest.images.map(imageOfStored)).toEqual([image])
    })

    it('keeps the type of each file', () => {
      const written = manifestOf([image], () => 'image/jpeg')

      expect(written.images[0]?.mime).toBe('image/jpeg')
    })
  })

  describe('variants', () => {
    it('reads a manifest of no image', () => {
      expect(readImagesManifest({ version: 1, images: [] }).ok).toBe(true)
    })

    it('keeps the images in the order they were written, back to front', () => {
      const other = placeReferenceImage('b-2', 'other.png', { width: 10, height: 10 }, [0, 0], 1)
      const read = readImagesManifest(manifestOf([image, other], () => 'image/png'))

      expect(read.ok && read.manifest.images.map((stored) => stored.id)).toEqual(['a-1', 'b-2'])
    })
  })

  describe('managed errors', () => {
    it.each([
      ['a wrong version', { version: 2, images: [] }],
      ['no list of images', { version: 1 }],
      ['an unknown key', { version: 1, images: [], extra: true }],
      ['text', 'not a manifest'],
      ['null', null],
    ])('refuses %s, and says why', (_name, raw) => {
      const read = readImagesManifest(raw)

      expect(read.ok).toBe(false)
      if (!read.ok) expect(read.reason).toMatch(/^not a manifest of reference images/)
    })

    it.each([
      ['an id that climbs out of the folder', { id: '../x' }],
      ['an id with a dot', { id: 'a.b' }],
      ['a type that is no image', { mime: 'text/html' }],
      ['an opacity over 100', { opacity: 101 }],
      ['a size of zero', { natural: { width: 0, height: 5 } }],
      [
        'a corner that is no number',
        {
          corners: [
            [0, 0],
            [1, 0],
            [1, 1],
            ['a', 1],
          ],
        },
      ],
    ])('refuses an entry with %s', (_name, patch) => {
      const entry = { ...manifestOf([image], () => 'image/png').images[0], ...patch }

      expect(readImagesManifest({ version: 1, images: [entry] }).ok).toBe(false)
    })

    it('refuses an opacity that is not a finite number', () => {
      const entry = { ...manifestOf([image], () => 'image/png').images[0], opacity: Number.NaN }

      expect(readImagesManifest({ version: 1, images: [entry] }).ok).toBe(false)
    })
  })

  describe('edge cases', () => {
    it('accepts an id of letters, digits and hyphens, 64 at most', () => {
      expect(isImageId('3f2b9c1e-aaaa-bbbb-cccc-000000000001')).toBe(true)
      expect(isImageId('a'.repeat(64))).toBe(true)
      expect(isImageId('a'.repeat(65))).toBe(false)
      expect(isImageId('')).toBe(false)
    })

    it('refuses the manifest’s own file name as an id, which an image’s file would overwrite', () => {
      expect(isImageId('images')).toBe(false)
      expect(isImageId('images-2')).toBe(true)
      const entry = {
        id: 'images',
        name: 'a.png',
        mime: 'image/png',
        natural: { width: 1, height: 1 },
        corners: [
          [0, 0],
          [1, 0],
          [1, 1],
          [0, 1],
        ],
        opacity: 50,
      }
      expect(readImagesManifest({ version: 1, images: [entry] }).ok).toBe(false)
    })

    it('accepts the type of an image file, and no other', () => {
      expect(isImageMime('image/svg+xml')).toBe(true)
      expect(isImageMime('image/')).toBe(false)
      expect(isImageMime('application/pdf')).toBe(false)
    })

    it('does not share what it writes with the image it was given', () => {
      const written = manifestOf([image], () => 'image/png')

      expect(written.images[0]?.natural).not.toBe(image.natural)
    })
  })
})
