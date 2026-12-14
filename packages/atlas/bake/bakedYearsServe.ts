/**
 * **The dev server serves a year's baked files** (ATLAS-598) — `names.<locale>.json`, `overlaps.json`, `bands.bin`,
 * `bands.tiles.bin`, `fills.tiles.bin` and `year.ready.bin` (ATLAS-638), written by
 * `bake:year` (`yearBake`) under `.baked/years/<year>/` — at the very paths the built site holds them, so the page
 * reads them as it does there and computes nothing.
 *
 * **Never a file older than the year it was computed from** (the dev, 2026-11-29, on the risk of a map retouched and
 * not baked again): a baked file is served only when it was written after the year's three files were last written —
 * and, for the names, after the content's file, whose territories name the countries (ATLAS-448).
 * Otherwise the request falls through — the page finds no file and computes, as it always did — and the server says
 * so once per file, with the command to run. A map is never shown with the bands, the names or the overlaps of an
 * earlier version of itself.
 */

import { createReadStream, statSync } from 'node:fs'
import { resolve } from 'node:path'

import { LOCALES } from '@europe-historical-atlas/core/i18n/locale'
import { bakedNamesFile } from '@europe-historical-atlas/core/pipeline/bakedNames'
import { BAKED_OVERLAPS_FILE } from '@europe-historical-atlas/core/pipeline/bakedOverlaps'
import {
  IMAGE_TILES_FILE,
  IMAGE_TILES_FOLDER,
} from '@europe-historical-atlas/core/pipeline/imageTiles'

import { GRID_FILES } from './bandsBake'
import { YEARS_FOLDER } from './yearBake'

import type { Plugin } from 'vite'

/** The files a year is computed from: a baked file older than any of them is stale. */
const YEAR_SOURCES = ['registry.json', 'polities.json', 'borders.json'] as const

/** The names' files, one per language of the page (ATLAS-448). */
const NAMES_FILES: ReadonlySet<string> = new Set(LOCALES.map(bakedNamesFile))

/**
 * The content's file, which the names are also computed from: a country is written by its territory's name (ATLAS-448).
 * From the public folder.
 */
const CONTENT_SOURCE = 'content/atlas.json'

/** Each baked file's name and the type it is served with. */
const BAKED_TYPES: Readonly<Record<string, string>> = {
  ...Object.fromEntries([...NAMES_FILES].map((file) => [file, 'application/json'])),
  [BAKED_OVERLAPS_FILE]: 'application/json',
  [IMAGE_TILES_FILE]: 'application/json',
  // The files cut on the relief's grid, from the one list the build emits and `bake:year` writes.
  ...Object.fromEntries(GRID_FILES.map(({ file }) => [file, 'application/octet-stream'])),
}

/**
 * The type a baked file is served with — an image tile is a PNG.
 * @param name - its path in the year's folder
 * @returns the type; `undefined` for a file that is not baked
 */
function bakedType(name: string): string | undefined {
  return name.startsWith(`${IMAGE_TILES_FOLDER}/`) ? 'image/png' : BAKED_TYPES[name]
}

/** What a request for a baked file comes to. */
export type BakedAnswer =
  /** Not a year's baked file: someone else's request. */
  | { readonly kind: 'other' }
  /** No baked file for it, or one older than the year: the page computes. */
  | { readonly kind: 'none'; readonly why: 'missing' | 'stale'; readonly year: number }
  /** A fresh file. */
  | { readonly kind: 'file'; readonly path: string; readonly type: string }

/** Where the server reads: the baked files and the years they were computed from. */
export interface BakedYearsFolders {
  /** The folder that holds the baked `years/<year>/…`. */
  readonly bakedDir: string
  /** The atlas's public folder, which holds the authored `years/<year>/…`. */
  readonly publicDir: string
}

/**
 * When a file was last written.
 * @param path - the file
 * @returns its modification time in ms, or `null` when there is no such file
 */
export function writtenAt(path: string): number | null {
  return statSync(path, { throwIfNoEntry: false })?.mtimeMs ?? null
}

/**
 * A request's path as the atlas's own, its base taken off: the server's middleware meets the URL before Vite takes the
 * base off itself, and the atlas is served under `/atlas/` (ATLAS-615) — on the dev server as on the site.
 * @param url - the request's path, its query included
 * @param base - the server's base, ending in `/`
 * @returns the path from the atlas's root, or the URL as it came when it is not under the base
 */
export function withoutBase(url: string, base: string): string {
  return url.startsWith(base) ? `/${url.slice(base.length)}` : url
}

/**
 * Decide what a request comes to.
 * @param url - the request's path, its query included
 * @param folders - where the baked files and the years are
 * @param mtime - when a file was last written, `null` for none; the disk's by default
 * @returns the file to serve, none (missing or stale), or another's request
 */
export function bakedAnswer(
  url: string,
  folders: BakedYearsFolders,
  mtime: (path: string) => number | null = writtenAt
): BakedAnswer {
  // A file of the year's folder, or one of its image tiles (`tiles/<tier>/<tx>-<ty>.png`).
  const match = /^\/years\/(\d+)\/((?:tiles\/\d+\/\d+-\d+\.png)|[^/?#]+)(?:[?#].*)?$/.exec(url)
  const name = match?.[2]
  const type = name === undefined ? undefined : bakedType(name)
  if (match === null || name === undefined || type === undefined) return { kind: 'other' }
  const year = Number(match[1])
  const path = resolve(folders.bakedDir, YEARS_FOLDER, String(year), name)
  const baked = mtime(path)
  if (baked === null) return { kind: 'none', why: 'missing', year }
  const sources = [
    ...YEAR_SOURCES.map((source) =>
      mtime(resolve(folders.publicDir, YEARS_FOLDER, String(year), source))
    ),
    ...(NAMES_FILES.has(name) ? [mtime(resolve(folders.publicDir, CONTENT_SOURCE))] : []),
  ]
  // A source that is not there is the year's own failure, said by the page: nothing baked is served for it.
  const fresh = sources.every((written) => written !== null && written <= baked)
  return fresh ? { kind: 'file', path, type } : { kind: 'none', why: 'stale', year }
}

/**
 * The plugin: on the dev server only, a year's baked files served when fresh.
 * @param folders - where the baked files and the years are
 * @returns the plugin
 */
export function bakedYearsServe(folders: BakedYearsFolders): Plugin {
  // Said once per file and reason, not at every opening of the map.
  const said = new Set<string>()
  return {
    name: 'atlas-baked-years-serve',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const answer = bakedAnswer(withoutBase(req.url ?? '', server.config.base), folders)
        if (answer.kind === 'file') {
          res.setHeader('Content-Type', answer.type)
          // Never kept by the browser: the next request must meet the freshness check again.
          res.setHeader('Cache-Control', 'no-store')
          createReadStream(answer.path).pipe(res)
          return
        }
        if (answer.kind === 'none') {
          const key = `${req.url ?? ''} ${answer.why}`
          if (!said.has(key)) {
            said.add(key)
            const year = String(answer.year)
            server.config.logger.warn(
              answer.why === 'stale'
                ? `[atlas] ${year}: its baked files are older than the map — computed in the page. Run: pnpm --filter @europe-historical-atlas/atlas bake:year ${year}`
                : `[atlas] ${year}: nothing baked — computed in the page. Run: pnpm --filter @europe-historical-atlas/atlas bake:year ${year}`
            )
          }
          // The page reads a 404 as « none »: without it Vite would answer its own page, as HTML.
          res.statusCode = 404
          res.end()
          return
        }
        next()
      })
    },
  }
}
