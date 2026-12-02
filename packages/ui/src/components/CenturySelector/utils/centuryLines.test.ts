import { describe, expect, it } from 'vitest'

import { createTranslator } from '@europe-historical-atlas/core/i18n/catalogue'

import { CENTURY_SELECTOR_MESSAGES } from '../i18n'

import { centuryLines } from './centuryLines'

const fr = createTranslator(CENTURY_SELECTOR_MESSAGES, 'fr')

describe('centuryLines', () => {
  describe('happy path', () => {
    it('words a century with a map: its name, what is heard of it, its year', () => {
      expect(centuryLines([{ century: 11, year: 1100 }], fr)).toEqual([
        {
          century: 11,
          name: 'XIᵉ siècle',
          shortName: 'XIᵉ',
          label: 'XIᵉ siècle, carte de 1100',
          year: 1100,
        },
      ])
    })
  })

  describe('variants', () => {
    it('words a century with no map as « non disponible »', () => {
      expect(centuryLines([{ century: 2, year: null }], fr)[0]?.label).toBe(
        'IIᵉ siècle, non disponible'
      )
    })

    it('words them in English to an English page', () => {
      const en = createTranslator(CENTURY_SELECTOR_MESSAGES, 'en')
      expect(centuryLines([{ century: 12, year: 1200 }], en)[0]?.label).toBe(
        '12th century, map of 1200'
      )
    })
  })

  // L3, L4: N/A — the messages are checked by the catalogue's test (CenturySelector.test.tsx).

  describe('edge cases', () => {
    it('writes the first century « Iᵉʳ siècle », « 1st century »', () => {
      const en = createTranslator(CENTURY_SELECTOR_MESSAGES, 'en')
      expect(centuryLines([{ century: 1, year: null }], fr)[0]?.name).toBe('Iᵉʳ siècle')
      expect(centuryLines([{ century: 1, year: null }], en)[0]?.name).toBe('1st century')
    })
  })
})
