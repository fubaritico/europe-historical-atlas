import { reactRouter } from '@react-router/dev/vite'
import { defineConfig } from 'vite'

import { ATLAS_ROUTE, atlasDevTarget, atlasPath } from './dev/atlasProxy'

/** The site's dev server's port, fixed — the one address of the development (`pnpm dev:site`). */
const SITE_DEV_PORT = 5190

/**
 * Vite config for the site — React Router's plugin, which brings React's transform with it. The map is not built here:
 * it is the atlas's own page (`packages/atlas`), reached by a plain link (`files/plans/atlas/site-routing.md` § 2b).
 *
 * **One address in development** (ATLAS-615, step 4): this server sends `/atlas` and everything under it to the atlas's
 * dev server, served under the same base — its page, its modules, its payloads and its hot reload (`ws`) — so the site
 * and the map are read at one address, as on the site (`dev/atlasProxy.ts`). `pnpm dev:site` starts the atlas's server with it (the dev, 2026-12-03: « je lance le
 * site, j'ai les pages, j'ai l'atlas »); started alone, while the atlas's is not running, `/atlas` answers the proxy's error.
 */
export default defineConfig({
  plugins: [reactRouter()],
  server: {
    port: SITE_DEV_PORT,
    strictPort: true,
    open: '/', // the site's home, never the map: `pnpm dev:site` keeps the atlas's server from opening its own

    proxy: {
      [ATLAS_ROUTE]: { target: atlasDevTarget(process.env), ws: true, rewrite: atlasPath },
    },
  },
})
