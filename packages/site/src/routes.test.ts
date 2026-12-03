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
      expect(paths).toEqual([...SITE_PAGES.map((page) => SITE_PATHS[page]), SITE_PATHS.legal])
    })

    it('serve each path by its own page’s module', () => {
      const pairs = (routes as { path: string; file: string }[]).map(({ path, file }) => [
        path,
        file,
      ])
      expect(pairs).toEqual([
        ['/', 'routes/home.tsx'],
        ['/sources', 'routes/sources.tsx'],
        ['/contribuer', 'routes/contribute.tsx'],
        ['/a-propos', 'routes/about.tsx'],
        ['/mentions-legales', 'routes/legal.tsx'],
      ])
    })
  })

  describe('edge cases', () => {
    it('hold no route for the map, which is the atlas’s own page', () => {
      const paths = (routes as { path: string }[]).map((entry) => entry.path)
      expect(paths).not.toContain('/atlas')
    })
  })

  // L2: N/A — one table, no variant. L3, L4: N/A — a list read at the build, nothing to refuse.
})
