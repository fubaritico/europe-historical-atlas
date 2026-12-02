import { reactRouter } from '@react-router/dev/vite'
import { defineConfig } from 'vite'

/**
 * Vite config for the site — React Router's plugin, which brings React's transform with it. The map is not built here:
 * it is the atlas's own page (`packages/atlas`), reached by a plain link (`files/plans/atlas/site-routing.md` § 2b).
 */
export default defineConfig({
  plugins: [reactRouter()],
})
