import { render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { catalogueMismatches } from '@europe-historical-atlas/core/i18n/catalogue'
import { createLocaleStore } from '@europe-historical-atlas/core/i18n/localeStore'

import { AnchorLink } from '../AnchorLink'
import { LocaleProvider } from '../LocaleProvider'

import { SITE_FOOTER_MESSAGES } from './i18n'
import { SiteFooter } from './SiteFooter'

import type { SiteLink } from '../SiteNav'
import type { Locale } from '@europe-historical-atlas/core/i18n/locale'

/**
 * The foot in a language.
 * @param locale - the language
 * @param link - how its links are made
 * @returns the rendering
 */
function renderFooter(
  locale: Locale = 'fr',
  link: SiteLink = AnchorLink
): ReturnType<typeof render> {
  return render(
    <LocaleProvider store={createLocaleStore(locale)}>
      <SiteFooter link={link} />
    </LocaleProvider>
  )
}

/** A stand-in for the router's link. */
function Marked({ href, children }: Readonly<{ href: string; children: React.ReactNode }>) {
  // Render
  return (
    <a href={href} data-made-by="router">
      {children}
    </a>
  )
}

describe('SiteFooter', () => {
  describe('happy path', () => {
    it('is the page’s foot: the frieze, the atlas’s name, the three links, the networks', () => {
      renderFooter()
      const footer = screen.getByRole('contentinfo')
      expect(footer.firstElementChild?.classList.contains('atlas-separator--frieze')).toBe(true)
      expect(within(footer).getByText('Europe Historical Atlas')).toBeTruthy()
      const links = within(
        within(footer).getByRole('list', { name: 'Pages du site' })
      ).getAllByRole('link')
      expect(links.map((link) => [link.textContent, link.getAttribute('href')])).toEqual([
        ['sources', '/sources'],
        ['à propos', '/a-propos'],
        ['mentions légales', '/mentions-legales'],
      ])
      expect(within(footer).getByRole('list', { name: 'Réseaux sociaux' })).toBeTruthy()
      expect(within(footer).getByRole('list', { name: 'Pages du site' }).getAttribute('role')).toBe(
        'list'
      )
    })

    it('states the licence of LICENSE: the outlines under CC BY-SA 4.0, the rest reserved', () => {
      renderFooter()
      const footer = screen.getByRole('contentinfo')
      expect(within(footer).getByRole('link', { name: 'CC BY-SA 4.0' }).getAttribute('href')).toBe(
        'https://creativecommons.org/licenses/by-sa/4.0/deed.fr'
      )
      expect(footer.textContent).toContain(
        'tracés des cartes sous CC BY-SA 4.0 · textes et logiciel © tous droits réservés'
      )
    })
  })

  describe('variants', () => {
    it('points an English reader to the deed in English', () => {
      renderFooter('en')
      expect(screen.getByRole('link', { name: 'CC BY-SA 4.0' }).getAttribute('href')).toBe(
        'https://creativecommons.org/licenses/by-sa/4.0/deed.en'
      )
    })

    it('speaks English', () => {
      renderFooter('en')
      expect(screen.getByRole('link', { name: 'about' })).toBeTruthy()
    })

    it('makes its links by the link it is handed', () => {
      renderFooter('fr', Marked)
      expect(screen.getByRole('link', { name: 'sources' }).getAttribute('data-made-by')).toBe(
        'router'
      )
    })
  })

  describe('managed errors', () => {
    it('has the same messages in both languages', () => {
      expect(catalogueMismatches(SITE_FOOTER_MESSAGES)).toEqual([])
    })
  })

  describe('unmanaged errors', () => {
    it('throws outside a language provider rather than speak a default language', () => {
      expect(() => render(<SiteFooter link={AnchorLink} />)).toThrow()
    })
  })

  describe('edge cases', () => {
    it('reads the name plainly, its drawn λ hidden', () => {
      const { container } = renderFooter()
      expect(
        container.querySelector('.atlas-text--signature [aria-hidden="true"]')?.textContent
      ).toBe('Europe Historicλl λtlλs')
    })
  })
})
