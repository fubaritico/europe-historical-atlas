import { fileURLToPath } from 'node:url'

import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

import { bakedYearsServe } from './bake/bakedYearsServe'
import { bandsBake } from './bake/bandsBake'
import { namesBake } from './bake/namesBake'
import { overlapsBake } from './bake/overlapsBake'
import { DEFAULT_RELIEF_PARAMS } from './src/tunables/params'

/**
 * A path in the atlas's package.
 * @param path - relative to this file
 * @returns the absolute path
 */
const here = (path: string): string => fileURLToPath(new URL(path, import.meta.url))

/** Where the built atlas is served on the site: one page of it, under this path (ATLAS-615). */
const ATLAS_BASE = '/atlas/'

/**
 * Vite config — the map in three.js, the interface over it in React (ATLAS-519, the dev, 2026-11-24: everything but the
 * canvas is React). HMR is on by default; the dev server opens the browser.
 *
 * `optimizeDeps.entries` is pinned to our own entry so Vite's dependency scanner does NOT crawl the
 * vendored three.js sources under `opensrc/` (its example `.html` files import many exotic packages that
 * aren't installed, which produced "could not be resolved" warnings). The watcher ignores them too.
 *
 * At build only, the countries' names of every year are placed ahead of the visit (`bake/namesBake.ts`, ATLAS-333), and
 * its overlaps computed (`bake/overlapsBake.ts`, ATLAS-399) and its bands measured (`bake/bandsBake.ts`, ATLAS-407).
 *
 * **Built, the atlas lives under `/atlas/`** (ATLAS-615, `files/plans/atlas/site-routing.md`): the site's pages are at the
 * root, the map is one page of it. The dev server stays at `/`; `vite preview` serves the build as the site does, under
 * the base (it resolves the config as `serve` with `isPreview`, Vite's `preview`). Every payload is read from under the
 * base (`loading/assets.ts`), so the same code serves all three.
 */
export default defineConfig(({ command, isPreview }) => ({
  base: command === 'build' || isPreview === true ? ATLAS_BASE : '/',
  server: {
    open: true,
    watch: { ignored: ['**/opensrc/**', '**/files/**'] },
  },
  optimizeDeps: { entries: ['index.html'] },
  plugins: [
    react(),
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
    }),
  ],
}))
