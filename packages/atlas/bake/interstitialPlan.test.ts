import { describe, expect, it } from 'vitest'

import { planInterstitial, widthsFor } from './interstitialPlan'

import type { PoolImage } from './interstitialPlan'

/** A map's view and a portrait, credited. */
const POOL: readonly PoolImage[] = [
  { id: 'carte', kind: 'map', file: 'carte.webp', focus: [0.5, 0.5] },
  {
    id: 'charlemagne',
    kind: 'portrait',
    file: 'charlemagne.jpg',
    focus: [0.5, 0.3],
    credit: 'Albrecht Dürer, Charlemagne, 1512',
  },
]

/**
 * The originals' widths.
 * @param file - an original
 * @returns its width
 */
function widthOf(file: string): number {
  return file === 'carte.webp' ? 1885 : 3000
}

describe('interstitialPlan', () => {
  describe('happy path', () => {
    it('makes each picture in each format and width, and lists them in a manifest the screen reads', () => {
      const plan = planInterstitial(POOL, widthOf)
      expect(plan.files).toHaveLength(2 * 3 + 2 * 3)
      const portrait = plan.manifest.images[1]
      expect(portrait?.credit).toBe('Albrecht Dürer, Charlemagne, 1512')
      expect(portrait?.files.avif.map((file) => file.file)).toEqual([
        'charlemagne-800.avif',
        'charlemagne-1600.avif',
        'charlemagne-2560.avif',
      ])
    })
  })

  describe('variants', () => {
    it('never enlarges: a narrower original is made at its own width, the widest left out', () => {
      expect(widthsFor(1885)).toEqual([800, 1600, 1885])
      expect(widthsFor(3000)).toEqual([800, 1600, 2560])
    })

    it('leaves a view of the map uncredited', () => {
      expect(planInterstitial(POOL, widthOf).manifest.images[0]).not.toHaveProperty('credit')
    })
  })

  describe('managed errors', () => {
    it('refuses two pictures of one name', () => {
      expect(() =>
        planInterstitial(
          [POOL[0], POOL[0]].filter((p) => p !== undefined),
          widthOf
        )
      ).toThrow('« carte »')
    })

    it.each([
      ['a name that is a path', { id: '../carte', file: 'carte.webp' }],
      ['a file in a folder', { id: 'carte', file: 'sub/carte.webp' }],
      ['a name with a capital', { id: 'Carte', file: 'carte.webp' }],
    ])('refuses %s: it would become a path on disk and a word of a srcset', (_, named) => {
      expect(() =>
        planInterstitial([{ ...named, kind: 'map', focus: [0.5, 0.5] }], widthOf)
      ).toThrow(/not named in small letters/)
    })

    it('refuses a focus outside the picture, as the screen would', () => {
      expect(() =>
        planInterstitial([{ id: 'x', kind: 'map', file: 'x.jpg', focus: [1.5, 0] }], widthOf)
      ).toThrow()
    })
  })

  describe('unmanaged errors', () => {
    it('refuses an original whose width could not be read', () => {
      expect(() => planInterstitial(POOL.slice(0, 1), () => 0)).toThrow()
    })
  })

  describe('edge cases', () => {
    it('makes an original narrower than the narrowest width at its own width alone', () => {
      expect(widthsFor(600)).toEqual([600])
    })
  })
})
