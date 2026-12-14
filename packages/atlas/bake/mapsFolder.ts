/**
 * **The maps' folder named by the build** (the dev, 2026-12-14: a map not prepared took 1.3 s, half of it asking Netlify
 * again for files the browser already held). A map's files keep their names from one build to the next, so the host
 * served them `max-age=0, must-revalidate`: every change of year waited one round trip per wave of files, 210 to 330 ms
 * each, measured on the site. Built, the years' folder — `index.json` and every map's files, the authored and the
 * generated — is moved under a name of its own, `maps/<build>`, which the page reads (`loading/assets.ts`) and the host
 * caches for good (`deploy/headers`): a new build is a new name, so no reader ever mixes two builds' files.
 *
 * The dev server keeps `years/` — it serves the working tree, retouched maps included, and caches nothing.
 */

import { existsSync, mkdirSync, renameSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'

import type { Plugin } from 'vite'

/** Where the years are, in the public folder and on the dev server. */
export const YEARS_FOLDER = 'years'

/**
 * The folder the page reads its maps from.
 * @param command - Vite's command: `serve` on the dev server, `build` for the site
 * @param build - what tells this build from the others, e.g. its time in base 36
 * @returns `years` on the dev server; `maps/<build>` built
 */
export function mapsFolder(command: 'serve' | 'build', build: string): string {
  return command === 'build' ? `maps/${build}` : YEARS_FOLDER
}

/**
 * Move a build's years' folder under the maps' folder.
 * @param outDir - the build's folder
 * @param folder - the maps' folder, relative to it
 * @throws {Error} when the build holds no years' folder — a site without its maps is refused, never shipped
 */
export function moveYears(outDir: string, folder: string): void {
  const from = join(outDir, YEARS_FOLDER)
  if (!existsSync(from))
    throw new Error(`[atlas] the build holds no ${YEARS_FOLDER}/ to move: ${from}`)
  const to = join(outDir, folder)
  mkdirSync(dirname(to), { recursive: true })
  renameSync(from, to)
}

/**
 * The plugin: at the end of a build — every year file written, the public folder's and the bakes' — the years' folder
 * moved under the maps' folder.
 * @param folder - the maps' folder ({@link mapsFolder})
 * @returns the plugin
 */
export function versionedMaps(folder: string): Plugin {
  let outDir = ''
  return {
    name: 'atlas-versioned-maps',
    apply: 'build',
    configResolved(config) {
      outDir = resolve(config.root, config.build.outDir)
    },
    closeBundle() {
      moveYears(outDir, folder)
    },
  }
}
