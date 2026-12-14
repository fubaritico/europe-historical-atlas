/// <reference types="vite/client" />

/**
 * The folder the maps are read from, under the base — `years` on the dev server and in the tests, `maps/<build>` on the
 * built site (`bake/mapsFolder.ts`), set by `define` in `vite.config.ts` and `vitest.config.ts`.
 */
declare const __MAPS_FOLDER__: string
