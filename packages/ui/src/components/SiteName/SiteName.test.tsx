import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { catalogueMismatches } from '@europe-historical-atlas/core/i18n/catalogue'
import { createLocaleStore } from '@europe-historical-atlas/core/i18n/localeStore'

import { LocaleProvider } from '../LocaleProvider'

import { SITE_NAME_MESSAGES } from './i18n'
import { SiteName } from './SiteName'

import type { Locale } from '@europe-historical-atlas/core/i18n/locale'

/**
 * The name in a language.
 * @param locale - the language
 * @param className - its place's class
 * @returns the rendering
 */
function renderName(locale: Locale = 'fr', className?: string): ReturnType<typeof render> {
  return render(
    <LocaleProvider store={createLocaleStore(locale)}>
      <SiteName {...(className === undefined ? {} : { className })} />
    </LocaleProvider>
  )
}

describe('SiteName', () => {
  describe('happy path', () => {
    it('draws the name with lot B’s « λ », hidden from a screen reader, which reads it plainly', () => {
      const { container } = renderName()
      expect(container.querySelector('[aria-hidden="true"]')?.textContent).toBe(
        'Europe Historicλl λtlλs'
      )
      expect(screen.getByText('Europe Historical Atlas').className).toBe('atlas-visually-hidden')
    })
  })

  describe('variants', () => {
    it('takes its place’s class beside its own', () => {
      const { container } = renderName('fr', 'atlas-site__name')
      const name = container.firstElementChild
      expect(name?.classList.contains('atlas-site-name')).toBe(true)
      expect(name?.classList.contains('atlas-site__name')).toBe(true)
    })

    it('reads the same name in English', () => {
      renderName('en')
      expect(screen.getByText('Europe Historical Atlas')).toBeTruthy()
    })
  })

  describe('managed errors', () => {
    it('has the same messages in both languages', () => {
      expect(catalogueMismatches(SITE_NAME_MESSAGES)).toEqual([])
    })
  })

  describe('unmanaged errors', () => {
    it('throws outside a language provider rather than speak a default language', () => {
      expect(() => render(<SiteName />)).toThrow()
    })
  })

  // L5: N/A — no input beyond a class.
})
