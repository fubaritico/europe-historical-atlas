import { render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { catalogueMismatches } from '@europe-historical-atlas/core/i18n/catalogue'
import { createLocaleStore } from '@europe-historical-atlas/core/i18n/localeStore'

import { LocaleProvider } from '../LocaleProvider'

import { SITE_NAV_MESSAGES } from './i18n'
import { SiteNav } from './SiteNav'

import type { SitePage } from './SiteNav'
import type { Locale } from '@europe-historical-atlas/core/i18n/locale'

/**
 * The bar in a language.
 * @param current - the page the reader is on
 * @param locale - the language
 * @returns the rendering
 */
function renderBar(current: SitePage = 'atlas', locale: Locale = 'fr'): ReturnType<typeof render> {
  return render(
    <LocaleProvider store={createLocaleStore(locale)}>
      <SiteNav current={current} />
    </LocaleProvider>
  )
}

describe('SiteNav', () => {
  describe('happy path', () => {
    it('is the site’s navigation: the atlas’s name, its three pages and its three networks', () => {
      renderBar()
      const bar = screen.getByRole('navigation', { name: 'Site' })
      expect(within(bar).getByText('Europe Historical Atlas')).toBeTruthy()
      expect(
        within(bar)
          .getAllByRole('listitem')
          .map((item) => item.textContent)
      ).toEqual(['Atlas', 'Sources', 'À propos', '', '', ''])
      const networks = within(bar).getByRole('list', { name: 'Réseaux sociaux' })
      expect(
        within(networks)
          .getAllByRole('img')
          .map((button) => button.getAttribute('aria-label'))
      ).toEqual(['Facebook', 'X (Twitter)', 'Instagram'])
    })
  })

  describe('variants', () => {
    it.each(['atlas', 'sources', 'about'] as const)(
      'marks the page « %s » as the one the reader is on',
      (page) => {
        const { container } = renderBar(page)
        const current = container.querySelectorAll('[aria-current="page"]')
        expect(current).toHaveLength(1)
        const expected = { atlas: 'Atlas', sources: 'Sources', about: 'À propos' }[page]
        expect(current[0]?.textContent).toBe(expected)
      }
    )

    it('speaks English', () => {
      renderBar('about', 'en')
      expect(screen.getByText('About').getAttribute('aria-current')).toBe('page')
      expect(screen.getByRole('list', { name: 'Social networks' })).toBeTruthy()
    })

    // The dev, 2026-12-01: no navigation link yet — React Router comes in a ticket of its own.
    it('holds no link yet', () => {
      const { container } = renderBar()
      expect(container.querySelectorAll('a')).toHaveLength(0)
    })

    it('writes the drawn name with lot B’s « λ » for a sighted reader, hidden from a screen reader', () => {
      const { container } = renderBar()
      const drawn = container.querySelector('.atlas-site__name [aria-hidden="true"]')
      expect(drawn?.textContent).toBe('Europe Historicλl λtlλs')
    })
  })

  describe('managed errors', () => {
    it('has the same messages in French and English', () => {
      expect(catalogueMismatches(SITE_NAV_MESSAGES)).toEqual([])
    })
  })

  // L4: N/A — the bar takes one page among three, typed; no value from outside.
  // L5: N/A — no state, no effect: nothing held between two renders.
})
