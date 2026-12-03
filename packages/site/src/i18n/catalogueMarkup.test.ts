import { describe, expect, it } from 'vitest'

import { LOCALES } from '@europe-historical-atlas/core/i18n/locale'
import { parseRichText } from '@europe-historical-atlas/core/i18n/richText'

import { SITE_MESSAGES } from '.'

/**
 * How many keys a text writes.
 * @param text - the text
 * @returns its `<kbd>` count
 */
function keys(text: string): number {
  return (text.match(/<kbd>/g) ?? []).length
}

describe('the site’s texts', () => {
  describe('happy path', () => {
    it.each(LOCALES)('hold no forbidden markup, in %s', (locale) => {
      for (const [key, text] of Object.entries(SITE_MESSAGES[locale])) {
        expect(() => parseRichText(text), key).not.toThrow()
      }
    })
  })

  describe('variants', () => {
    it('write the same keys in both languages, as many in each', () => {
      for (const [key, text] of Object.entries(SITE_MESSAGES.fr)) {
        expect(keys(SITE_MESSAGES.en[key as keyof typeof SITE_MESSAGES.en]), key).toBe(keys(text))
      }
    })
  })

  // L3, L4, L5: N/A — a reading of the catalogues as written; the forbidden markup's own cases are `core/i18n/richText`'s.
})
