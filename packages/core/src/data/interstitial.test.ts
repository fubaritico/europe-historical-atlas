import { describe, expect, it } from 'vitest'

import { interstitialPictureOf, readInterstitialManifest } from './interstitial'

import type { InterstitialImage } from './interstitial'

/**
 * A picture of the manifest.
 * @param id - its name
 * @returns the picture
 */
function picture(id: string): InterstitialImage {
  return {
    id,
    kind: 'map',
    focus: [0.5, 0.4],
    files: {
      avif: [{ width: 800, file: `${id}-800.avif` }],
      webp: [{ width: 800, file: `${id}-800.webp` }],
    },
  }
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
  })

  describe('variants', () => {
    it('reads a portrait as a portrait', () => {
      const manifest = readInterstitialManifest({
        version: 1,
        images: [{ ...picture('a'), kind: 'portrait' }],
      })
      expect(manifest.images[0]?.kind).toBe('portrait')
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
      ['an unknown kind', { version: 1, images: [{ ...picture('a'), kind: 'sculpture' }] }],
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
    it('reads a manifest with no picture', () => {
      expect(readInterstitialManifest({ version: 1, images: [] }).images).toEqual([])
    })
  })
})

describe('interstitialPictureOf', () => {
  /** The pictures' folder, as the atlas's base gives it on the site. */
  const FOLDER = '/atlas/images/interstitial/'

  /** A picture in two widths. */
  const WIDE: InterstitialImage = {
    id: 'loin',
    kind: 'map',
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
        kind: 'map',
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
