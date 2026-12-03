import { render, screen, within } from '@testing-library/react'
import { createRoutesStub } from 'react-router'
import { describe, expect, it, vi } from 'vitest'

import { createLocaleStore } from '@europe-historical-atlas/core/i18n/localeStore'
import { LocaleProvider } from '@europe-historical-atlas/ui/components/LocaleProvider'

import { ATLAS_PATH } from '../../deploy/assemble'

import Home, { meta } from './home'

import type { Locale } from '@europe-historical-atlas/core/i18n/locale'

/**
 * The Atlas page alone, under a router (its links to the site's pages are the router's) and in a language.
 * @param locale - the language
 * @returns the rendering
 */
function renderHome(locale: Locale = 'fr'): ReturnType<typeof render> {
  const Stub = createRoutesStub([{ path: '/', Component: Home }])
  return render(
    <LocaleProvider store={createLocaleStore(locale)}>
      <Stub initialEntries={['/']} />
    </LocaleProvider>
  )
}

describe('the Atlas page', () => {
  describe('happy path', () => {
    it('reads as plate 16: one h1, then its four sections, each an h2 naming it', async () => {
      renderHome()
      const title = await screen.findByRole('heading', { level: 1 })
      expect(title.textContent).toContain("L'Atlas")
      expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1)
      const sections = screen
        .getAllByRole('region')
        .map((region) => region.getAttribute('aria-labelledby'))
      expect(sections).toEqual(['atlas-seen', 'atlas-controls', 'atlas-legend', 'atlas-unseen'])
      expect(screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)).toEqual([
        "Ce que l'on voit",
        'Les commandes',
        'La légende',
        'Travaux en cours',
      ])
    })

    it('opens the map where the deploy puts it (`ATLAS_PATH`), so the two cannot drift apart', async () => {
      renderHome()
      const opens = await screen.findAllByRole('link', { name: "Ouvrir l'atlas" })
      expect(opens.map((open) => open.getAttribute('href'))).toEqual([ATLAS_PATH, ATLAS_PATH])
    })

    it('opens the map by a plain link, and tells how it is made by the About page', async () => {
      renderHome()
      const opens = await screen.findAllByRole('link', { name: "Ouvrir l'atlas" })
      expect(opens).toHaveLength(2) // under the lead, and at the end beside « Comment c'est fait » (the dev, 2026-12-03)
      for (const open of opens) {
        expect(open.getAttribute('href')).toBe('/atlas')
        expect(open.classList.contains('atlas-button-link--dark')).toBe(true)
      }
      const how = screen.getByRole('link', { name: "Comment c'est fait" })
      expect(how.getAttribute('href')).toBe('/a-propos')
      expect(how.classList.contains('atlas-button-link--light')).toBe(true)
    })
  })

  describe('variants', () => {
    it('shows the map’s still from the site’s own origin, described', async () => {
      renderHome()
      const still = await screen.findByRole('img', { name: /L'atlas en 1100, vu de loin/ })
      expect(still.getAttribute('src')).toBe('/images/atlas-1100.jpg')
    })

    it('lists every sign the map plants, the events’ icons then the cities’ marks', async () => {
      const { container } = renderHome()
      await screen.findByRole('heading', { level: 1 })
      const legend = container.querySelector('dl')
      expect(legend).not.toBeNull()
      expect(
        [...(legend?.querySelectorAll('.atlas-legend__sign') ?? [])].map((sign) =>
          sign.getAttribute('data-sign')
        )
      ).toEqual([
        'swords',
        'tower',
        'oriflamme',
        'crown',
        'tomb',
        'tiara',
        'cathedral',
        'pin',
        'capital',
        'large-city',
        'city',
      ])
      expect(within(legend as HTMLElement).getAllByRole('term')[5]?.textContent).toBe('Un concile')
    })

    it('speaks English', async () => {
      renderHome('en')
      expect(await screen.findAllByRole('link', { name: 'Open the atlas' })).toHaveLength(2)
      expect(screen.getByRole('heading', { level: 2, name: 'The legend' })).toBeTruthy()
    })
  })

  describe('managed errors', () => {
    // L3: N/A — the page reads only its catalogue, checked in both languages by the frame's suite.
    it('names its tab', () => {
      expect(meta()).toEqual([{ title: 'Europe Historical Atlas' }])
    })
  })

  describe('unmanaged errors', () => {
    it('shows nothing of itself outside a language provider, rather than speak a default language', () => {
      const logged = vi.spyOn(console, 'error').mockImplementation(() => undefined)
      const Stub = createRoutesStub([{ path: '/', Component: Home }])
      render(<Stub initialEntries={['/']} />)
      // The translation throws; React Router catches it in its own boundary, which says it: the page never shows
      // half-made, and never silently.
      expect(screen.getByRole('heading', { name: /no language in context/ })).toBeTruthy()
      expect(screen.queryByRole('heading', { level: 1 })).toBeNull()
      logged.mockRestore()
    })
  })

  describe('edge cases', () => {
    it('leads to the Sources page from the last section, by a button', async () => {
      renderHome()
      const link = await screen.findByRole('link', { name: 'Sources' })
      expect(link.getAttribute('href')).toBe('/sources')
      expect(link.classList.contains('atlas-button-link--dark')).toBe(true)
    })

    it('hides its ornaments from a screen reader', async () => {
      const { container } = renderHome()
      await screen.findByRole('heading', { level: 1 })
      for (const ornament of container.querySelectorAll('.atlas-separator, .atlas-legend__mark')) {
        expect(ornament.getAttribute('aria-hidden')).toBe('true')
      }
    })
  })
})
