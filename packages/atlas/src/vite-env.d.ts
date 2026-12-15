/// <reference types="vite/client" />

/**
 * Every map's folders, by year — written by the build (`bake/mapFolders.ts`, REPO-731) into `define` in `vite.config.ts`;
 * empty on the dev server and in the tests (`vitest.config.ts`), where a map's files are under `years/<year>/`.
 */
declare const __MAP_FOLDERS__: Readonly<
  Record<string, { readonly map: string; readonly names: string }>
>

/**
 * The files the build bakes for the startup, their paths under the base (`bake/startupFiles.ts`) — `null` each on the dev
 * server and in the tests, where the page computes them in its worker.
 */
declare const __STARTUP_FILES__: {
  readonly bareTerrain: string | null
  readonly coast: string | null
}
