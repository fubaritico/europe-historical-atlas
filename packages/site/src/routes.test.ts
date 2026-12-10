import { describe, expect, it, vi } from 'vitest'

import { SITE_PAGES, SITE_PATHS } from '@europe-historical-atlas/ui/components/SiteNav'

// React Router's route helpers read the application's folder, which only its build sets: a stand-in records each route.
vi.mock('@react-router/dev/routes', () => ({
  index: (file: string) => ({ path: '/', file }),
  route: (path: string, file: string) => ({ path: `/${path}`, file }),
}))

const { default: routes } = await import('./routes')

describe('the site’s routes', () => {
  describe('happy path', () => {
    it('serve every page of the site at the interface’s own path — the bar’s, then the foot’s legal notice', () => {
      const paths = (routes as { path: string }[]).map((entry) => entry.path)
      const own = paths.filter((path) => !path.startsWith(`${SITE_PATHS.sources}/`))
      expect(own).toEqual([...SITE_PAGES.map((page) => SITE_PATHS[page]), SITE_PATHS.legal])
    })

    it('serve each path by its own page’s module', () => {
      const pairs = (routes as { path: string; file: string }[]).map(({ path, file }) => [
        path,
        file,
      ])
      expect(pairs).toEqual([
        ['/', 'routes/home.tsx'],
        ['/sources', 'routes/sources.tsx'],
        ['/sources/oeuvre/:work', 'routes/sourcesWork.tsx'],
        ['/sources/:year', 'routes/sourcesYear.tsx'],
        ['/sources/:year/ouvrages', 'routes/sourcesWorks.tsx'],
        ['/sources/:year/contradictions/:page?', 'routes/sourcesContradictions.tsx'],
        ['/sources/:year/vassaux/:page?', 'routes/sourcesVassals.tsx'],
        ['/sources/:year/villes/*', 'routes/sourcesCities.tsx'],
        ['/contribuer', 'routes/contribute.tsx'],
        ['/a-propos', 'routes/about.tsx'],
        ['/mentions-legales', 'routes/legal.tsx'],
      ])
    })
  })

  describe('variants', () => {
    // ATLAS-678: the pages of sources live under the Sources page, which the site's bar then underlines (`pageOf`).
    it('serve the pages of sources under the Sources page’s own path', () => {
      const paths = (routes as { path: string }[]).map((entry) => entry.path)
      const under = paths.filter((path) => path.startsWith(`${SITE_PATHS.sources}/`))
      expect(under).toEqual([
        '/sources/oeuvre/:work',
        '/sources/:year',
        '/sources/:year/ouvrages',
        '/sources/:year/contradictions/:page?',
        '/sources/:year/vassaux/:page?',
        '/sources/:year/villes/*',
      ])
    })
  })

  describe('edge cases', () => {
    it('hold no route for the map, which is the atlas’s own page', () => {
      const paths = (routes as { path: string }[]).map((entry) => entry.path)
      expect(paths).not.toContain('/atlas')
    })
  })

  // L3, L4: N/A — a list read at the build, nothing to refuse.
})
