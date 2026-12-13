import { describe, expect, it, vi } from 'vitest'

import { placeReferenceImage } from './referenceImage'
import {
  imageFilePath,
  imageOfStored,
  imagesManifestPath,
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

    it('keeps the manifest and the images’ files apart, whatever an id is called', () => {
      expect(imagesManifestPath('1400')).toBe('1400/images.json')
      expect(imageFilePath('1400', 'a-1', 'image/png')).toBe('1400/images/a-1.png')
      expect(imageFilePath('1400', 'images', 'image/png')).toBe('1400/images/images.png')
      expect(imageFilePath('1400', 'registry', 'image/png')).not.toBe('1400/registry.json')
    })

    // CARTO-730: the image is kept as the file it is, by its type's extension — never a JSON of base64.
    it('names an image’s file by its type’s extension', () => {
      expect(imageFilePath('500', 'a-1', 'image/jpeg')).toBe('500/images/a-1.jpg')
      expect(imageFilePath('500', 'a-1', 'image/webp')).toBe('500/images/a-1.webp')
      expect(imageFilePath('500', 'a-1', 'image/PNG')).toBe('500/images/a-1.png')
    })

    // Review SEC-001: the name on disk is never the request's to choose.
    it('keeps a type off the list, an SVG or one named like a page, under `.bin`', () => {
      expect(imageFilePath('500', 'a-1', 'image/html')).toBe('500/images/a-1.bin')
      expect(imageFilePath('500', 'a-1', 'image/svg+xml')).toBe('500/images/a-1.bin')
      expect(imageFilePath('500', 'a-1', 'image/heic')).toBe('500/images/a-1.bin')
    })

    it('finds no extension in an object’s inherited keys', () => {
      expect(imageFilePath('500', 'a-1', 'image/constructor')).toBe('500/images/a-1.bin')
      expect(imageFilePath('500', 'a-1', 'image/toString')).toBe('500/images/a-1.bin')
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

describe('the envelope in the manifest (EHA-699)', () => {
  const entry = {
    id: 'a-1',
    name: 'plate.png',
    mime: 'image/png',
    natural: { width: 100, height: 50 },
    corners: [
      [0, 0],
      [100, 0],
      [100, 50],
      [0, 50],
    ],
    opacity: 80,
  }

  it('writes an image’s arc or cone and reads it back, and leaves a flat image without the key', () => {
    const arc = { ...image, warp: { style: 'arc', axis: 'horizontal', bend: 30 } } as const
    const cone = { ...image, id: 'b', warp: { style: 'cone', curvature: 40 } } as const
    const written = manifestOf([arc, cone, { ...image, id: 'c' }], () => 'image/png')
    const read = readImagesManifest(JSON.parse(JSON.stringify(written)))

    expect(read.ok).toBe(true)
    if (read.ok) {
      expect(read.manifest.images.map(imageOfStored).map((each) => each.warp)).toEqual([
        arc.warp,
        cone.warp,
        undefined,
      ])
      expect('warp' in (read.manifest.images[2] ?? {})).toBe(false)
    }
  })

  it('keeps the progressive stretch, the hidden original and what an image was merged from', () => {
    const stretched = { ...image, stretch: 40, stretchStart: 25 }
    const merged = { ...image, id: 'b', mergedFrom: 'a' }
    const original = { ...image, id: 'a', hidden: true } as const
    const written = manifestOf([original, merged, stretched], () => 'image/png')
    const read = readImagesManifest(JSON.parse(JSON.stringify(written)))

    expect(read.ok).toBe(true)
    if (read.ok) {
      const back = read.manifest.images.map(imageOfStored)
      expect(back[0]?.hidden).toBe(true)
      expect(back[1]?.mergedFrom).toBe('a')
      expect(back[2]).toMatchObject({ stretch: 40, stretchStart: 25 })
    }
  })

  it('reads a map kept before the stretch was the image’s own: the envelope’s extras are dropped, its stretch kept', () => {
    const old = manifestOf([image], () => 'image/png')
    const legacy = JSON.parse(JSON.stringify(old)) as { images: Record<string, unknown>[] }
    legacy.images[0] = {
      ...legacy.images[0],
      warp: { style: 'cone', curvature: 40, centre: 10, anchor: 31, stretch: 28 },
    }
    const read = readImagesManifest(legacy)

    expect(read.ok).toBe(true)
    if (read.ok) {
      const [first] = read.manifest.images.map(imageOfStored)
      expect(first?.warp).toEqual({ style: 'cone', curvature: 40 })
      expect(first?.stretch).toBe(28)
      expect(first?.stretchStart).toBeUndefined()
    }
  })

  it('says, once read, which settings of an older envelope are left behind', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const legacy = JSON.parse(JSON.stringify(manifestOf([image], () => 'image/png'))) as {
      images: Record<string, unknown>[]
    }
    legacy.images[0] = {
      ...legacy.images[0],
      warp: { style: 'arc', axis: 'horizontal', bend: 20, horizontal: 0, vertical: 15 },
    }

    expect(readImagesManifest(legacy).ok).toBe(true)
    expect(warn).toHaveBeenCalledTimes(1)
    expect(String(warn.mock.calls[0]?.[0])).toContain('vertical')
    expect(String(warn.mock.calls[0]?.[0])).not.toContain('horizontal')
    warn.mockRestore()
  })

  it('says nothing of a manifest in the format of now', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)

    expect(readImagesManifest(manifestOf([image], () => 'image/png')).ok).toBe(true)
    expect(warn).not.toHaveBeenCalled()
    warn.mockRestore()
  })

  it('keeps an image’s lock through a save and a reading (CARTO-708)', () => {
    const read = readImagesManifest(manifestOf([{ ...image, locked: true }], () => 'image/png'))

    expect(read.ok).toBe(true)
    if (read.ok) expect(read.manifest.images.map(imageOfStored)[0]?.locked).toBe(true)
  })

  it('keeps where a stretch starts even with no stretch, so a start set first is not lost', () => {
    const read = readImagesManifest(manifestOf([{ ...image, stretchStart: 40 }], () => 'image/png'))

    expect(read.ok).toBe(true)
    if (read.ok) {
      const [first] = read.manifest.images.map(imageOfStored)
      expect(first?.stretch).toBeUndefined()
      expect(first?.stretchStart).toBe(40)
    }
  })

  it('refuses an envelope out of its range, of a style nobody knows, or with a stray key', () => {
    const bad = [
      { style: 'arc', axis: 'horizontal', bend: 101, horizontal: 0, vertical: 0 },
      { style: 'cone', curvature: -101, centre: 0 },
      { style: 'arc', axis: 'horizontal', bend: 10, centre: 101 },
      { style: 'wave', bend: 10 },
      { style: 'arc', axis: 'horizontal', bend: 10, horizontal: 0, vertical: 0, extra: 1 },
    ]
    for (const warp of bad) {
      expect(readImagesManifest({ version: 1, images: [{ ...entry, warp }] }).ok).toBe(false)
    }
  })

  it('refuses corners that fold, which no perspective can carry a picture onto', () => {
    const folded = [
      [0, 0],
      [100, 0],
      [0, 50],
      [100, 50],
    ]

    expect(readImagesManifest({ version: 1, images: [{ ...entry, corners: folded }] }).ok).toBe(
      false
    )
  })
})
