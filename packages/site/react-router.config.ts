import type { Config } from '@react-router/dev/config'

/**
 * React Router's configuration for the site (ATLAS-615, `files/plans/atlas/site-routing.md`): framework mode, **no server
 * at runtime** (`ssr: false`), and every page of `src/routes.ts` rendered to HTML at the build (`prerender: true` — the
 * static paths), so a page is read, and found by a search engine, before any script runs. Turning to server rendering
 * later is `ssr: true` and Netlify's adapter, the routes unchanged (decision R-2).
 */
export default {
  appDirectory: 'src',
  ssr: false,
  // The static paths of `src/routes.ts`, then every page of sources of every year whose map is online (ATLAS-678):
  // listed from the same reading of the export the pages' loaders answer from.
  prerender: async ({ getStaticPaths }) => {
    const { siteSources } = await import('./src/sources/sourcesData.server')
    const { yearPaths } = await import('./src/sources/sourcePaths')
    const { workPaths } = await import('./src/sources/workPageData.server')
    const sources = siteSources()
    return [
      ...getStaticPaths(),
      ...workPaths(sources),
      ...sources.published.flatMap((year) => {
        const { index, vassals, contradictions } = sources.year(year)
        const pages = { links: vassals.length, contradictions: contradictions.length }
        return yearPaths(index, sources.addressOf, pages)
      }),
    ]
  },
} satisfies Config
