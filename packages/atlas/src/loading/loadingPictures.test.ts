import { afterEach, describe, expect, it, vi } from 'vitest'

import { readPagePictures } from './loadingPictures'

import type { InterstitialPicture } from '@europe-historical-atlas/core/data/interstitial'

/** Two pictures as the page drew them, the second an artist's work. */
const DRAWN: readonly InterstitialPicture[] = [
  {
    id: 'loin',
    avif: '/atlas/images/interstitial/loin-800.avif 800w',
    webp: '/atlas/images/interstitial/loin-800.webp 800w',
    src: '/atlas/images/interstitial/loin-800.webp',
    position: '35% 55%',
  },
  {
    id: 'durer',
    avif: '/atlas/images/interstitial/durer-800.avif 800w',
    webp: '/atlas/images/interstitial/durer-800.webp 800w',
    src: '/atlas/images/interstitial/durer-800.webp',
    position: '50% 30%',
    credit: 'Albrecht Dürer, Charlemagne, 1512',
  },
]

/**
 * The page's element holding a text, as the build writes it.
 * @param text - its text
 * @returns the element
 */
function holding(text: string): Element {
  const element = document.createElement('script')
  element.type = 'application/json'
  element.textContent = text
  return element
}

afterEach(() => {
  vi.restoreAllMocks()
})

describe('readPagePictures', () => {
  describe('happy path', () => {
    it('reads the pictures the page drew, in their order', () => {
      expect(readPagePictures(holding(JSON.stringify(DRAWN)))).toEqual(DRAWN)
    })
  })

  // L2: N/A — one way to read them; a credit or none is the reader's (core).

  describe('managed errors', () => {
    it('says in the console a page that holds no pictures, and hands none: the backdrop shows', () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
      expect(readPagePictures(null)).toEqual([])
      expect(warn).toHaveBeenCalledOnce()
    })

    it('says in the console pictures it cannot read, and hands none', () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
      expect(readPagePictures(holding(JSON.stringify([{ id: 'loin' }])))).toEqual([])
      expect(warn).toHaveBeenCalledOnce()
    })
  })

  describe('unmanaged errors', () => {
    it('never throws on a text that is not JSON', () => {
      vi.spyOn(console, 'warn').mockImplementation(() => undefined)
      expect(readPagePictures(holding('<not json'))).toEqual([])
    })
  })

  describe('edge cases', () => {
    it('hands an empty list for a page that drew none', () => {
      expect(readPagePictures(holding('[]'))).toEqual([])
    })
  })
})
