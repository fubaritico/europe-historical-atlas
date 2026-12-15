/// <reference types="vite/client" />

/**
 * Every map's folders, by year — written by the build (`bake/mapFolders.ts`, REPO-731) into `define` in `vite.config.ts`;
 * empty on the dev server and in the tests (`vitest.config.ts`), where a map's files are under `years/<year>/`.
 */
declare const __MAP_FOLDERS__: Readonly<
  Record<string, { readonly map: string; readonly names: string }>
>

/**
 * The bare terrain baked by the build, its path under the base (`bake/terrainImage.ts`) — `null` on the dev server and
 * in the tests, where the page bakes it in its worker.
 */
declare const __BARE_TERRAIN__: string | null
