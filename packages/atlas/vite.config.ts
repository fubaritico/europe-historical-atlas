import { fileURLToPath } from 'node:url'

import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

import { FILL_TILE_CELLS } from '@europe-historical-atlas/core/pipeline/fillTileRanges'

import { bakedYearsServe } from './bake/bakedYearsServe'
import { bandsBake } from './bake/bandsBake'
import { imageTilesBake } from './bake/imageTilesBake'
import { loadingShell, loadingShellSheets } from './bake/loadingShell'
import { mapsFolder, versionedMaps } from './bake/mapsFolder'
import { namesBake } from './bake/namesBake'
import { overlapsBake } from './bake/overlapsBake'
import { DEFAULT_RELIEF_PARAMS } from './src/tunables/params'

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
 * At build only, the countries' names of every year are placed ahead of the visit (`bake/namesBake.ts`, ATLAS-333), and
 * its overlaps computed (`bake/overlapsBake.ts`, ATLAS-399) and its bands measured, whole and by tile
 * (`bake/bandsBake.ts`, ATLAS-407, ATLAS-638).
 *
 * **The atlas lives under `/atlas/`** (ATLAS-615, `files/plans/atlas/site-routing.md`): the site's pages are at the
 * root, the map is one page of it — built, previewed and on the dev server alike, so that the site's dev server can send
 * `/atlas` to this one and the two read as one address (step 4: the site's own `/@vite/client` and `/src/…` would meet
 * the atlas's at the root). Every payload is read from under the base (`loading/assets.ts`); the baked years' server takes
 * it off before reading a path (`bake/bakedYearsServe.ts`).
 *
 * **Built, the maps are read from a folder named by the build** (`bake/mapsFolder.ts`, the dev, 2026-12-14): the host
 * caches it for good, so a change of year no longer asks again for files the browser holds. `__MAPS_FOLDER__` tells the
 * page where (`loading/assets.ts`).
 */
export default defineConfig(({ command }) => {
  const maps = mapsFolder(command, Date.now().toString(36))
  return {
    base: ATLAS_BASE,
    define: { __MAPS_FOLDER__: JSON.stringify(maps) },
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
      namesBake({
        publicDir: here('./public'),
        face: here('./src/scene/political/names/face/fondamento.woff2'),
        heightmapMeta: here('./public/heightmaps/europe-dem-z6-1920.json'),
      }),
      overlapsBake(here('./public')),
      // The dev server's half of ATLAS-598: a year's baked files (`bake:year`), served while they are fresh.
      bakedYearsServe({ bakedDir: here('./.baked'), publicDir: here('./public') }),
      bandsBake({
        publicDir: here('./public'),
        heightmapMeta: here('./public/heightmaps/europe-dem-z6-1920.json'),
        segments: DEFAULT_RELIEF_PARAMS.segments,
        tileCells: FILL_TILE_CELLS,
      }),
      // The countries in pictures, a pyramid of tiles a year (`files/plans/atlas/image-tiles.md`).
      imageTilesBake({
        publicDir: here('./public'),
        heightmapMeta: here('./public/heightmaps/europe-dem-z6-1920.json'),
        segments: DEFAULT_RELIEF_PARAMS.segments,
      }),
      // Last: every year file written, the years' folder moved under the build's name.
      versionedMaps(maps),
    ],
  }
})
