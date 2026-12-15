import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

/**
 * Vitest config for the atlas — jsdom, and here the DOM is genuinely the subject.
 *
 * `CameraStateStore` persists through `sessionStorage`, `devPanel` builds a real lil-gui against the document,
 * and `ui/` mounts the shared interface (`@europe-historical-atlas/ui`, React) beside the canvas, the splash and the notices plain DOM. Those suites are testing browser behaviour, so they need a browser's
 * objects. WebGL is not among them: the renderer is injected, so it is a mock in tests. The React plugin is declared here
 * as well as in `vite.config.ts`, which this file replaces rather than extends: without it a `.tsx` suite fails to parse
 * at its first tag (the Cartographer's lesson).
 *
 * **The interface's stylesheet is loaded for real** (`css.include`, 2026-12-01) — the shared interface's, matched by its real path
 * in `packages/ui` since the components moved there (2026-12-02), as `packages/ui/vitest.config.ts` does for its own suites: a test that renders inside
 * `.atlas-interface` then gets its `pointer-events`, and `user-event` refuses a click on what the sheet leaves
 * unclickable — how a list that let its clicks fall through to the map went unseen (ATLAS-609). Every other sheet stays
 * out, as Vitest's default.
 *
 * `computeWorker.ts` is excluded from coverage rather than from the run: it is the worker's entry point, a few
 * lines of wiring around `serveCompute`, and it is `core` that owns and tests the compute itself.
 */
export default defineConfig({
  plugins: [react()],
  // The dev server's table of the maps' folders, empty (`bake/mapFolders.ts`): this file replaces `vite.config.ts`, its
  // `define` included.
  define: {
    __MAP_FOLDERS__: JSON.stringify({}),
    __STARTUP_FILES__: JSON.stringify({ bareTerrain: null, coast: null }),
  },
  test: {
    environment: 'jsdom',
    // `bake/` is what the site's build computes ahead (ATLAS-333): its tests run in node, each file saying so.
    include: ['src/**/*.test.{ts,tsx}', 'bake/**/*.test.ts'],
    setupFiles: ['./vitest.setup.ts'],
    css: { include: [/ui\/src\/styles\/interface\.css$/] },
    coverage: {
      provider: 'v8',
      reporter: ['text', 'lcov'],
      reportsDirectory: 'coverage',
      include: ['src/**/*.{ts,tsx}', 'bake/**/*.ts'],
      exclude: ['**/*.test.{ts,tsx}', '**/testing/**', '**/computeWorker.ts'],
    },
  },
})
