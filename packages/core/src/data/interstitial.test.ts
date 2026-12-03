import { describe, expect, it } from 'vitest'

import {
  drawInterstitial,
  interstitialPictureOf,
  readInterstitialManifest,
  readInterstitialPictures,
} from './interstitial'

import type { InterstitialImage } from './interstitial'

/**
 * A picture of the manifest.
 * @param id - its name
 * @returns the picture
 */
function picture(id: string): InterstitialImage {
  return {
    id,
    focus: [0.5, 0.4],
    files: {
      avif: [{ width: 800, file: `${id}-800.avif` }],
      webp: [{ width: 800, file: `${id}-800.webp` }],
    },
  }
}

/** Five pictures. */
const POOL = ['a', 'b', 'c', 'd', 'e'].map(picture)

/**
 * A fixed sequence standing in for `Math.random`.
 * @param values - the numbers it gives, in turn, then 0
 * @returns the generator
 */
function sequence(...values: number[]): () => number {
  return () => values.shift() ?? 0
}

describe('interstitial', () => {
  describe('happy path', () => {
    it('reads a manifest as written', () => {
      const manifest = readInterstitialManifest({
        version: 1,
        images: [{ ...picture('a'), credit: 'Dürer' }],
      })
      expect(manifest.images[0]?.credit).toBe('Dürer')
    })

    it('draws as many pictures as asked, each once', () => {
      const drawn = drawInterstitial(POOL, 4, Math.random)
      expect(drawn).toHaveLength(4)
      expect(new Set(drawn.map((image) => image.id)).size).toBe(4)
    })
  })

  describe('variants', () => {
    it('draws by the numbers it is given', () => {
      // 0.99 → the last of five (e); 0 → the first of the four left (a); 0.7 → the third of three (d of b, c, d).
      expect(drawInterstitial(POOL, 3, sequence(0.99, 0, 0.7)).map((image) => image.id)).toEqual([
        'e',
        'a',
        'd',
      ])
    })

    it('draws all there are when asked for more', () => {
      expect(drawInterstitial(POOL.slice(0, 2), 4, Math.random)).toHaveLength(2)
    })
  })

  describe('managed errors', () => {
    it.each([
      ['another version', { version: 2, images: [] }],
      [
        'a focus outside the picture',
        { version: 1, images: [{ ...picture('a'), focus: [1.2, 0.5] }] },
      ],
      [
        'a picture with no webp',
        {
          version: 1,
          images: [{ ...picture('a'), files: { avif: picture('a').files.avif, webp: [] } }],
        },
      ],
      ['an unknown field', { version: 1, images: [{ ...picture('a'), alt: 'x' }] }],
      ['a name that is a path', { version: 1, images: [{ ...picture('a'), id: '../a' }] }],
      [
        'a file whose name would split a srcset',
        {
          version: 1,
          images: [
            {
              ...picture('a'),
              files: { avif: picture('a').files.avif, webp: [{ width: 800, file: 'a 1x,b.webp' }] },
            },
          ],
        },
      ],
    ])('refuses %s', (_, json) => {
      expect(() => readInterstitialManifest(json)).toThrow()
    })
  })

  describe('unmanaged errors', () => {
    it('refuses what is not a manifest at all', () => {
      expect(() => readInterstitialManifest(null)).toThrow()
    })
  })

  describe('edge cases', () => {
    it('draws nothing from an empty manifest', () => {
      expect(drawInterstitial([], 4, Math.random)).toEqual([])
    })

    it('leaves the manifest as it was', () => {
      const pool = [...POOL]
      drawInterstitial(pool, 3, Math.random)
      expect(pool).toEqual(POOL)
    })
  })
})

describe('interstitialPictureOf', () => {
  /** The pictures' folder, as the atlas's base gives it on the site. */
  const FOLDER = '/atlas/images/interstitial/'

  /** A picture in two widths. */
  const WIDE: InterstitialImage = {
    id: 'loin',
    focus: [0.35, 0.55],
    files: {
      avif: [
        { width: 800, file: 'loin-800.avif' },
        { width: 1600, file: 'loin-1600.avif' },
      ],
      webp: [
        { width: 800, file: 'loin-800.webp' },
        { width: 1600, file: 'loin-1600.webp' },
      ],
    },
  }

  describe('happy path', () => {
    it('writes its two formats as srcsets under the folder, its narrowest WebP as src, its focus as a position', () => {
      expect(interstitialPictureOf(WIDE, FOLDER)).toEqual({
        id: 'loin',
        avif: '/atlas/images/interstitial/loin-800.avif 800w, /atlas/images/interstitial/loin-1600.avif 1600w',
        webp: '/atlas/images/interstitial/loin-800.webp 800w, /atlas/images/interstitial/loin-1600.webp 1600w',
        src: '/atlas/images/interstitial/loin-800.webp',
        position: '35% 55%',
      })
    })
  })

  describe('variants', () => {
    it('carries the credit of an artist’s work', () => {
      const durer = { ...WIDE, credit: 'Albrecht Dürer' }
      expect(interstitialPictureOf(durer, FOLDER).credit).toBe('Albrecht Dürer')
    })
  })

  describe('managed errors', () => {
    it('refuses a picture with no WebP file, one the manifest’s reader would have refused', () => {
      const bare = { ...WIDE, files: { avif: WIDE.files.avif, webp: [] } }
      expect(() => interstitialPictureOf(bare, FOLDER)).toThrow('« loin » has no WebP file')
    })
  })

  // L4: N/A — it reads a typed picture and calls nothing.

  describe('edge cases', () => {
    it('writes a focus at the edges, and to a tenth of a percent', () => {
      expect(interstitialPictureOf({ ...WIDE, focus: [0, 1] }, FOLDER).position).toBe('0% 100%')
      expect(interstitialPictureOf({ ...WIDE, focus: [0.3333, 0.6667] }, FOLDER).position).toBe(
        '33.3% 66.7%'
      )
    })
  })
})

describe('readInterstitialPictures', () => {
  /** A picture as the page drew it. */
  const DRAWN = {
    id: 'a',
    avif: 'a.avif 800w',
    webp: 'a.webp 800w',
    src: 'a.webp',
    position: '50% 40%',
  }

  describe('happy path', () => {
    it('reads the pictures the page drew', () => {
      expect(readInterstitialPictures([DRAWN, { ...DRAWN, id: 'b', credit: 'Rubens' }])).toEqual([
        DRAWN,
        { ...DRAWN, id: 'b', credit: 'Rubens' },
      ])
    })
  })

  // L2: N/A — one shape.

  describe('managed errors', () => {
    it.each([
      ['a picture missing a field', [{ id: 'a' }]],
      ['an empty srcset', [{ ...DRAWN, avif: '' }]],
      ['an unknown field', [{ ...DRAWN, alt: 'x' }]],
    ])('refuses %s', (_, json) => {
      expect(() => readInterstitialPictures(json)).toThrow()
    })
  })

  describe('unmanaged errors', () => {
    it('refuses what is not a list', () => {
      expect(() => readInterstitialPictures({ pictures: [] })).toThrow()
    })
  })

  describe('edge cases', () => {
    it('reads an empty list', () => {
      expect(readInterstitialPictures([])).toEqual([])
    })
  })
})
