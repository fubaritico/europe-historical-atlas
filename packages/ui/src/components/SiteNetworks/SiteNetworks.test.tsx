import { render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { catalogueMismatches } from '@europe-historical-atlas/core/i18n/catalogue'
import { createLocaleStore } from '@europe-historical-atlas/core/i18n/localeStore'

import { LocaleProvider } from '../LocaleProvider'

import { SITE_NETWORKS_MESSAGES } from './i18n'
import { SiteNetworks } from './SiteNetworks'
import { SITE_NETWORKS } from './socialNetworks'

import type { Locale } from '@europe-historical-atlas/core/i18n/locale'

/**
 * The networks in a language.
 * @param locale - the language
 * @returns the rendering
 */
function renderNetworks(locale: Locale = 'fr'): ReturnType<typeof render> {
  return render(
    <LocaleProvider store={createLocaleStore(locale)}>
      <SiteNetworks />
    </LocaleProvider>
  )
}

describe('SiteNetworks', () => {
  describe('happy path', () => {
    it('lists the three networks, each a named image in its round', () => {
      renderNetworks()
      const list = screen.getByRole('list', { name: 'Réseaux sociaux' })
      // Said in the markup, for Safari, which drops a list's role once its markers are removed.
      expect(list.getAttribute('role')).toBe('list')
      expect(list.classList.contains('atlas-site-networks')).toBe(true)
      const names = within(list)
        .getAllByRole('img')
        .map((image) => image.getAttribute('aria-label'))
      expect(names).toEqual(['Facebook', 'X (Twitter)', 'Instagram'])
    })
  })

  describe('variants', () => {
    it('names them in English', () => {
      renderNetworks('en')
      expect(screen.getByRole('list', { name: 'Social networks' })).toBeTruthy()
    })
  })

  describe('managed errors', () => {
    it('has the same messages in both languages', () => {
      expect(catalogueMismatches(SITE_NETWORKS_MESSAGES)).toEqual([])
    })
  })

  describe('unmanaged errors', () => {
    it('throws outside a language provider rather than speak a default language', () => {
      expect(() => render(<SiteNetworks />)).toThrow()
    })
  })

  describe('edge cases', () => {
    it('draws one glyph per network, hidden from a screen reader', () => {
      const { container } = renderNetworks()
      expect(container.querySelectorAll('svg[aria-hidden="true"]')).toHaveLength(
        SITE_NETWORKS.length
      )
    })
  })
})
