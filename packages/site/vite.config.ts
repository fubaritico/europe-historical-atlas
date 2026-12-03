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
 * and the map are read at one address, as on the site (`dev/atlasProxy.ts`). The atlas's server must be running (`pnpm dev`); while it is not,
 * `/atlas` answers the proxy's error.
 */
export default defineConfig({
  plugins: [reactRouter()],
  server: {
    port: SITE_DEV_PORT,
    strictPort: true,
    proxy: {
      [ATLAS_ROUTE]: { target: atlasDevTarget(process.env), ws: true, rewrite: atlasPath },
    },
  },
})
