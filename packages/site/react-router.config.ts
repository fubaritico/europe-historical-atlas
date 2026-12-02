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
  prerender: true,
} satisfies Config
