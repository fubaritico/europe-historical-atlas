import { describe, expect, it } from 'vitest'

import { createTranslator } from '@europe-historical-atlas/core/i18n/catalogue'

import { SITE_MESSAGES } from '../i18n'

import { atlasLegend } from './atlasLegend'

describe('atlasLegend', () => {
  describe('happy path', () => {
    it('gives every sign its own words, the council its tiara', () => {
      const legend = atlasLegend(createTranslator(SITE_MESSAGES, 'fr'))
      expect(legend).toHaveLength(11)
      expect(legend[5]).toEqual({
        sign: { kind: 'event', icon: 'tiara' },
        term: 'Un concile',
        line: 'Une assemblée d’évêques, souvent réunie par le pape, qui tranche des questions de foi et de discipline.',
      })
    })
  })

  describe('variants', () => {
    it('speaks English', () => {
      expect(atlasLegend(createTranslator(SITE_MESSAGES, 'en'))[0]?.term).toBe('A battle')
    })
  })

  describe('managed errors', () => {
    // L3: N/A — the words' keys are typed against the catalogue; a missing one does not compile.
    it('leaves no term or line empty', () => {
      for (const entry of atlasLegend(createTranslator(SITE_MESSAGES, 'fr'))) {
        expect(entry.term).not.toBe('')
        expect(entry.line).not.toBe('')
      }
    })
  })

  describe('unmanaged errors', () => {
    it('lets a translator that throws throw', () => {
      expect(() =>
        atlasLegend(() => {
          throw new Error('no catalogue')
        })
      ).toThrow('no catalogue')
    })
  })

  describe('edge cases', () => {
    it('lists each sign once', () => {
      const signs = atlasLegend(createTranslator(SITE_MESSAGES, 'fr')).map((entry) =>
        JSON.stringify(entry.sign)
      )
      expect(new Set(signs).size).toBe(signs.length)
    })
  })
})
