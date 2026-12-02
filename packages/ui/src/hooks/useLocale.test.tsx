import { renderToString } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import { createLocaleStore } from '@europe-historical-atlas/core/i18n/localeStore'

import { LocaleContext } from '../i18n/localeContext'

import { useLocale } from './useLocale'

import type { Locale } from '@europe-historical-atlas/core/i18n/locale'

/**
 * Says the page's language.
 * @returns the language, as text
 */
function SaysLocale() {
  // Context
  const locale = useLocale()

  // Render
  return <span>{locale}</span>
}

/**
 * The language a server renders, as the site's build does each page (ATLAS-615).
 * @param locale - the store's language
 * @returns the HTML
 */
function renderedOnServer(locale: Locale): string {
  return renderToString(
    <LocaleContext value={createLocaleStore(locale)}>
      <SaysLocale />
    </LocaleContext>
  )
}

describe('useLocale', () => {
  describe('happy path', () => {
    it('renders on a server in its store’s language — the site’s pages are built so', () => {
      expect(renderedOnServer('fr')).toBe('<span>fr</span>')
    })
  })

  describe('variants', () => {
    it('renders English on a server for an English store', () => {
      expect(renderedOnServer('en')).toBe('<span>en</span>')
    })
  })

  describe('managed errors', () => {
    it('throws outside a language provider, on a server as in a browser', () => {
      expect(() => renderToString(<SaysLocale />)).toThrow(/LocaleProvider/)
    })
  })

  // L4: N/A — the store is synchronous. L5: following a change in the browser is `LocaleProvider`'s suite.
})
