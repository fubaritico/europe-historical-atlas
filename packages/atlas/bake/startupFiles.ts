/**
 * **What the build bakes for the page's startup** — the files every visit would otherwise compute before its first map:
 * the bare terrain (`terrainImage.ts`) and the coast (`coastBake.ts`). Baked once by the config, written into the bundle
 * by one plugin, and named to the page by `__STARTUP_FILES__` — `null` each on the dev server, which computes them in
 * its worker (`loading/stages/bareTerrain.ts`, `loading/stages/coast.ts`).
 */

import { bakeCoast } from './coastBake'
import { bakeBareTerrain } from './terrainImage'

import type { BakedFile } from './bakedFile'
import type { Plugin } from 'vite'

/** The startup's files, baked. */
export interface StartupFiles {
  /** The bare terrain, a WebP. */
  readonly bareTerrain: BakedFile
  /** The land mask's coast, gzipped. */
  readonly coast: BakedFile
}

/** Where each startup file is under the base — what `__STARTUP_FILES__` holds; `null` when the build wrote none. */
export interface StartupFileNames {
  /** The bare terrain's path. */
  readonly bareTerrain: string | null
  /** The coast's path. */
  readonly coast: string | null
}

/**
 * Bake the startup's files from the public folder.
 * @param publicDir - the atlas's public folder, holding the relief and the land mask
 * @returns the files
 * @throws when the relief or the mask cannot be read, or a file cannot be written
 */
export async function bakeStartupFiles(publicDir: string): Promise<StartupFiles> {
  return { bareTerrain: await bakeBareTerrain(publicDir), coast: bakeCoast(publicDir) }
}

/**
 * Where each startup file is, for the page.
 * @param files - the files baked, `null` on the dev server
 * @returns their paths, or `null` each
 */
export function startupFileNames(files: StartupFiles | null): StartupFileNames {
  return {
    bareTerrain: files?.bareTerrain.fileName ?? null,
    coast: files?.coast.fileName ?? null,
  }
}

/**
 * The build's half: the startup's files written into the bundle, each under its own name.
 * @param files - the files baked by the config, `null` on the dev server
 * @returns the plugin
 */
export function startupFilesBake(files: StartupFiles | null): Plugin {
  return {
    name: 'atlas-startup-files',
    apply: 'build',
    generateBundle() {
      if (files === null) return
      for (const { fileName, bytes } of [files.bareTerrain, files.coast]) {
        this.emitFile({ type: 'asset', fileName, source: bytes })
      }
    },
  }
}
