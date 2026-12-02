import { render, screen } from '@testing-library/react'
import { createRoutesStub } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { catalogueMismatches } from '@europe-historical-atlas/core/i18n/catalogue'

import { SITE_MESSAGES } from './i18n'
import App, { ErrorBoundary } from './root'
import About from './routes/about'
import Home from './routes/home'
import Sources from './routes/sources'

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
        { path: 'sources', Component: Sources },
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
    it('shows the page of the path under the site’s bar, that page underlined', async () => {
      renderSite('/sources')
      expect(await screen.findByRole('heading', { name: 'Sources', level: 1 })).toBeTruthy()
      const bar = screen.getByRole('navigation', { name: 'Site' })
      expect(bar.querySelector('[aria-current="page"]')?.textContent).toBe('Sources')
    })

    it('opens the map from the Atlas page by a plain link to its own page', async () => {
      renderSite('/')
      const open = await screen.findByRole('link', { name: "Ouvrir l'atlas" })
      expect(open.getAttribute('href')).toBe('/atlas')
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
