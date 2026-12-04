import { describe, expect, it } from 'vitest'

import { cityName } from './cityName'

import type { ContentCity } from './contentFormat'

/** Ankara, as the export writes its place. */
const place: ContentCity['place'] = {
  id: '67',
  name: { fr: 'Ankara', en: null },
  lon: 32.85,
  lat: 39.93,
  wikidata: 'Q3640',
  existsFrom: null,
  existsTo: null,
}

const ancyra = {
  place,
  periodName: [
    { language: 'fr', form: 'Ancyre' },
    { language: 'en', form: 'Ancyra' },
  ],
} satisfies Pick<ContentCity, 'place' | 'periodName'>

describe('cityName', () => {
  describe('happy path', () => {
    it('writes the name of the time in the reader’s language', () => {
      expect(cityName(ancyra, 'fr')).toBe('Ancyre')
      expect(cityName(ancyra, 'en')).toBe('Ancyra')
    })
  })

  describe('variants', () => {
    it('writes the place’s name when the sheet names no name of the time', () => {
      expect(cityName({ place, periodName: null }, 'fr')).toBe('Ankara')
    })

    it('writes the place’s English name to an English reader when it has one', () => {
      const cologne = { ...place, name: { fr: 'Cologne', en: 'Cologne (en)' } }
      expect(cityName({ place: cologne, periodName: null }, 'en')).toBe('Cologne (en)')
      expect(cityName({ place: cologne, periodName: null }, 'fr')).toBe('Cologne')
    })
  })

  // L3–L4: N/A — a pure reading of a checked export; a missing form is an answer, below.
  describe('edge cases', () => {
    // The dev, 2026-12-04: the page's language, then English, then French — the name of the time first
    it('writes the name of the time in English for a reader whose language it has no form in', () => {
      expect(cityName(ancyra, 'de')).toBe('Ancyra')
    })

    it('writes the French name of the time when it has no other form', () => {
      expect(cityName({ place, periodName: [{ language: 'fr', form: 'Ancyre' }] }, 'en')).toBe(
        'Ancyre'
      )
    })
  })
})
