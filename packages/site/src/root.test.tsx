import { render, screen } from '@testing-library/react'
import { createRoutesStub } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { catalogueMismatches } from '@europe-historical-atlas/core/i18n/catalogue'
import { TAB_MARK_SIDE, brandMarkSvg } from '@europe-historical-atlas/core/utils/brandMark'

import { SITE_MESSAGES } from './i18n'
import App, { ErrorBoundary, links } from './root'
import About from './routes/about'
import Home from './routes/home'
import Sources from './routes/sources'

import type { ComponentType } from 'react'

/**
 * A route that fails to render — what the error boundary is for.
 * @returns never
 */
function Broken(): never {
  throw new Error('a page that cannot render')
}

/**
 * The site's routes under its frame, as `routes.ts` lays them, the error boundary of the root included.
 * @param path - the path the reader opens
 * @returns the rendering
 */
function renderSite(path: string): ReturnType<typeof render> {
  const Stub = createRoutesStub([
    {
      path: '/',
      Component: App,
      ErrorBoundary,
      children: [
        { index: true, Component: Home },
        // The Sources page is handed its dates by its loader (ATLAS-678): here an empty stack, the export never read
        {
          path: 'sources',
          Component: Sources as ComponentType,
          loader: () => ({ dates: [] }),
          HydrateFallback: () => null,
        },
        { path: 'a-propos', Component: About },
        { path: 'casse', Component: Broken },
      ],
    },
  ])
  return render(<Stub initialEntries={[path]} />)
}

afterEach(() => {
  vi.restoreAllMocks()
})

describe('the site’s frame', () => {
  describe('happy path', () => {
    it('gives the tab the atlas’s mark, the one of the atlas, the Cartographer and the CMS', () => {
      const [icon] = links()
      expect(icon?.rel).toBe('icon')
      expect(decodeURIComponent(icon?.href.replace('data:image/svg+xml,', '') ?? '')).toBe(
        brandMarkSvg(TAB_MARK_SIDE)
      )
    })

    it('shows the page of the path under the site’s bar, that page underlined', async () => {
      renderSite('/sources')
      expect(await screen.findByRole('heading', { name: 'Sources', level: 1 })).toBeTruthy()
      const bar = screen.getByRole('navigation', { name: 'Site' })
      expect(bar.querySelector('[aria-current="page"]')?.textContent).toBe('Sources')
    })

    it('opens the map from the Atlas page by a plain link to its own page', async () => {
      renderSite('/')
      const [open] = await screen.findAllByRole('link', { name: "Ouvrir l'atlas" })
      expect(open?.getAttribute('href')).toBe('/atlas')
    })
  })

  describe('the foot at the bottom of the window (the dev, 2026-12-03)', () => {
    // jsdom lays nothing out: this proves the structure the sheet needs — a column holding the bar, the page that grows
    // and the foot, last. In a browser: a short page (the error's) shows the foot against the window's bottom edge, a
    // long one (the Atlas page) pushes it below the fold (`.atlas-page`: `min-height: 100dvh`, `.atlas-page__main`:
    // `flex: 1 0 auto`, `ui/styles/page.css`).
    it('lays the bar, the page and the foot in one column, the foot last', async () => {
      renderSite('/sources')
      await screen.findByRole('heading', { level: 1 })
      const main = screen.getByRole('main')
      const column = main.parentElement
      expect(column?.classList.contains('atlas-page')).toBe(true)
      expect(main.classList.contains('atlas-page__main')).toBe(true)
      expect([...(column?.children ?? [])].map((child) => child.tagName)).toEqual([
        'HEADER',
        'MAIN',
        'FOOTER',
      ])
      expect(column?.lastElementChild).toBe(screen.getByRole('contentinfo'))
    })

    it('keeps the foot on a page that failed, under its message', async () => {
      const logged = vi.spyOn(console, 'error').mockImplementation(() => undefined)
      renderSite('/casse')
      await screen.findByRole('alert')
      expect(screen.getByRole('main').nextElementSibling).toBe(screen.getByRole('contentinfo'))
      logged.mockRestore()
    })
  })

  describe('variants', () => {
    it('shows the About page under the bar, About underlined', async () => {
      renderSite('/a-propos')
      expect(await screen.findByRole('heading', { name: 'À propos', level: 1 })).toBeTruthy()
      const bar = screen.getByRole('navigation', { name: 'Site' })
      expect(bar.querySelector('[aria-current="page"]')?.textContent).toBe('À propos')
    })
  })

  describe('managed errors', () => {
    it('shows a page that failed as a plain sentence in the site’s frame, and says it in the console', async () => {
      const logged = vi.spyOn(console, 'error').mockImplementation(() => undefined)
      renderSite('/casse')
      const alert = await screen.findByRole('alert')
      expect(alert.textContent).toContain("Cette page ne s'affiche pas")
      expect(screen.getByRole('navigation', { name: 'Site' })).toBeTruthy()
      expect(logged.mock.calls.some(([tag]) => tag === '[Site] a page failed to render')).toBe(true)
    })

    it('has the same messages in French and English', () => {
      expect(catalogueMismatches(SITE_MESSAGES)).toEqual([])
    })
  })

  describe('edge cases', () => {
    it('underlines no page of the bar on a path that is none of them', async () => {
      const logged = vi.spyOn(console, 'error').mockImplementation(() => undefined)
      renderSite('/casse')
      await screen.findByRole('alert')
      const bar = screen.getByRole('navigation', { name: 'Site' })
      expect(bar.querySelector('[aria-current="page"]')).toBeNull()
      logged.mockRestore()
    })
  })

  // L4: the technical text shows in development only (`import.meta.env.DEV`); Vitest runs as development, and the
  // production branch is the build's — read in the built pages, not stubbed here.
  // N/A: `Layout` (the HTML document) is rendered by React Router's build only; its output is read in `build/client`.
})
