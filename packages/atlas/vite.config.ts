import { fileURLToPath } from 'node:url'

import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

import { createFolderStore } from './bake/bakeStore'
import { bakedYearsServe } from './bake/bakedYearsServe'
import { loadingShell, loadingShellSheets } from './bake/loadingShell'
import { mapFolderTable, mapFoldersBake } from './bake/mapFolders'
import { bakeStartupFiles, startupFileNames, startupFilesBake } from './bake/startupFiles'
import { ATLAS_BAKE_PATHS } from './bake/yearBake'

/**
 * A path in the atlas's package.
 * @param path - relative to this file
 * @returns the absolute path
 */
const here = (path: string): string => fileURLToPath(new URL(path, import.meta.url))

/** Where the atlas is served: one page of the site, under this path (ATLAS-615) — built, previewed and in development. */
const ATLAS_BASE = '/atlas/'

/**
 * The atlas's dev server's port, fixed: the site's dev server sends `/atlas` to it (`packages/site/vite.config.ts`), so
 * a second atlas started beside the first is refused rather than moved to another port the site would not find.
 */
const ATLAS_DEV_PORT = 5173

/**
 * Vite config — the map in three.js, the interface over it in React (ATLAS-519, the dev, 2026-11-24: everything but the
 * canvas is React). HMR is on by default; the dev server opens the browser.
 *
 * `optimizeDeps.entries` is pinned to our own entry so Vite's dependency scanner does NOT crawl the
 * vendored three.js sources under `opensrc/` (its example `.html` files import many exotic packages that
 * aren't installed, which produced "could not be resolved" warnings). The watcher ignores them too.
 *
 * At build only, every map's files are computed ahead of the visit — its names (ATLAS-333), overlaps (ATLAS-399), the
 * year settled with its tribes (ATLAS-638) and its image tiles (ATLAS-635) — a map at a time, and only for a map whose fingerprint is
 * new (`bake/mapFolders.ts`, REPO-731).
 *
 * **The atlas lives under `/atlas/`** (ATLAS-615, `files/plans/atlas/site-routing.md`): the site's pages are at the
 * root, the map is one page of it — built, previewed and on the dev server alike, so that the site's dev server can send
 * `/atlas` to this one and the two read as one address (step 4: the site's own `/@vite/client` and `/src/…` would meet
 * the atlas's at the root). Every payload is read from under the base (`loading/assets.ts`); the baked years' server takes
 * it off before reading a path (`bake/bakedYearsServe.ts`).
 *
 * **Built, each map is in a folder named by what it is made from** (`bake/mapFolders.ts`, REPO-731): only a map whose
 * fingerprint is new is baked — the others come from the store of the maps already baked, `ATLAS_BAKE_STORE` or
 * `.bake-store/` beside this file — and a map not retouched keeps its folder, so neither the host nor the reader's
 * browser takes it again. `__MAP_FOLDERS__` tells the page where each is (`loading/mapRoutes.ts`).
 *
 * **Built, the startup's files are baked here once** (`bake/startupFiles.ts`): the bare terrain (~5 s) and the coast
 * (~2 s), which every visit computed before its first map; `__STARTUP_FILES__` names them, `null` each on the dev server,
 * which computes them in its worker.
 */
export default defineConfig(async ({ command }) => {
  const building = command === 'build'
  const folders = building ? mapFolderTable(ATLAS_BAKE_PATHS) : {}
  const startup = building ? await bakeStartupFiles(ATLAS_BAKE_PATHS.publicDir) : null
  return {
    base: ATLAS_BASE,
    define: {
      __MAP_FOLDERS__: JSON.stringify(folders),
      __STARTUP_FILES__: JSON.stringify(startupFileNames(startup)),
    },
    server: {
      port: ATLAS_DEV_PORT,
      strictPort: true,
      // Launched with the site (`pnpm dev:site`), the site opens the browser on its home; alone (`pnpm dev`), the map.
      open: process.env.ATLAS_DEV_OPEN === 'false' ? false : ATLAS_BASE,
      watch: { ignored: ['**/opensrc/**', '**/files/**'] },
    },
    optimizeDeps: { entries: ['index.html'] },
    plugins: [
      react(),
      // The loading screen ahead of the atlas's script (ATLAS-523): its pictures drawn and the first preloaded by the page;
      // built, the screen itself in HTML.
      loadingShell({
        manifest: here('./public/images/interstitial/manifest.json'),
        folder: `${ATLAS_BASE}images/interstitial/`,
      }),
      // On the dev server, the screen's sheets by a module script of their own, laid before Vite rewrites its import.
      loadingShellSheets(),
      // The dev server's half of ATLAS-598: a year's baked files (`bake:year`), served while they are fresh.
      bakedYearsServe({ bakedDir: here('./.baked'), publicDir: here('./public') }),
      // Every map's files in its own folders: from the store, or baked and kept there (REPO-731).
      mapFoldersBake({
        paths: ATLAS_BAKE_PATHS,
        folders,
        store: createFolderStore(process.env.ATLAS_BAKE_STORE ?? here('./.bake-store')),
      }),
      // The startup's files baked above, written into the bundle.
      startupFilesBake(startup),
    ],
  }
})
