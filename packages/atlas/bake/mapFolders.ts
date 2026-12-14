/**
 * **Each map in a folder of its own, named by what it is made from** (REPO-731; the dev, 2026-12-14: hundreds of maps,
 * _« on ne pousse que ce qui est différent »_). Built, a map's files are under `maps/<year>-<fingerprint>/` and its names
 * under `maps/<year>-n<fingerprint>/` (`mapKeys`): a map not retouched keeps its folder from a build to the next, so
 * the host is sent nothing new for it and the reader's browser keeps it (`deploy/headers` caches `/maps/*` for good). The
 * page asks for `years/<year>/<file>` as on the dev server; the table of folders, written into its script, routes each
 * request (`loading/mapRoutes.ts`). The manifest stays `years/index.json`, read anew at each visit.
 *
 * **Only what is new is baked**: each map's files are read from the store of the maps already baked (`bakeStore`) under
 * their fingerprint, and baked and kept there when none is.
 */

import { existsSync, mkdirSync, readdirSync, renameSync } from 'node:fs'
import { join, resolve } from 'node:path'

import { parseYearManifest } from '@europe-historical-atlas/core/data/yearManifest'

import { mapKeys } from './mapKeys'
import { bakeYearMap, bakeYearNameFiles } from './yearBake'
import { YEARS_FOLDER, readJson } from './yearOnDisk'

import type { BakeStore, StoredFile } from './bakeStore'
import type { YearBakePaths } from './yearBake'
import type { MapFolder, MapFolderTable } from '../src/loading/mapRoutes'
import type { Plugin } from 'vite'

/** The files of a year's folder that are not its map's: the reference images a map is traced from stay out of it. */
const NOT_THE_MAP = /^images(\.json)?$/

/**
 * Every map's folders, from the fingerprints of its files on disk.
 * @param paths - where the atlas's files stand
 * @returns the table, a row a year of the manifest
 * @throws when the manifest or a file a fingerprint is made from is missing
 */
export function mapFolderTable(paths: YearBakePaths): MapFolderTable {
  const manifest = parseYearManifest(
    readJson(resolve(paths.publicDir, YEARS_FOLDER, 'index.json')),
    '/years/index.json'
  )
  return Object.fromEntries(
    manifest.years.map((year) => {
      const keys = mapKeys(paths, year)
      return [
        String(year),
        { map: `maps/${String(year)}-${keys.map}`, names: `maps/${String(year)}-n${keys.names}` },
      ]
    })
  )
}

/**
 * A year's files from the store, or baked and kept there.
 * @param store - the store
 * @param key - their key in it, the folder's name
 * @param bake - what bakes them
 * @returns the files, and whether they were baked
 */
function storedOrBaked(
  store: BakeStore,
  key: string,
  bake: () => readonly StoredFile[]
): { files: readonly StoredFile[]; baked: boolean } {
  const kept = store.read(key)
  if (kept !== null) return { files: kept, baked: false }
  const files = bake()
  store.write(key, files)
  return { files, baked: true }
}

/**
 * A baked file's place in a map's folder: its path without the `years/<year>/` the bake writes it under.
 * @param folder - the map's folder
 * @param year - the year
 * @param path - the file's path from the bake
 * @returns its place in the build
 * @throws when the bake wrote it outside the year's folder — a defect
 */
export function placedIn(folder: string, year: number, path: string): string {
  const prefix = `${YEARS_FOLDER}/${String(year)}/`
  if (!path.startsWith(prefix)) throw new Error(`[atlas] ${path} is not a file of ${String(year)}`)
  return `${folder}/${path.slice(prefix.length)}`
}

/**
 * A folder's key in the store: its name, without `maps/`.
 * @param folder - the folder, `maps/<year>-<fingerprint>`
 * @returns the key
 */
function storeKey(folder: string): string {
  return folder.slice('maps/'.length)
}

/** What the maps' plugin needs. */
export interface MapFoldersBake {
  /** Where the atlas's files stand. */
  readonly paths: YearBakePaths
  /** The table of folders, the very one written into the page's script. */
  readonly folders: MapFolderTable
  /** The store of the maps already baked. */
  readonly store: BakeStore
}

/**
 * The plugin, at build: every map's files emitted into its folders — from the store when they are kept, baked and kept
 * otherwise — then the year's own files moved from `years/<year>/` into its map's folder.
 * @param bake - the atlas's files, the table, the store
 * @returns the plugin
 */
export function mapFoldersBake(bake: MapFoldersBake): Plugin {
  let outDir = ''
  return {
    name: 'atlas-map-folders',
    apply: 'build',
    configResolved(config) {
      outDir = resolve(config.root, config.build.outDir)
    },
    generateBundle() {
      for (const [yearText, folder] of Object.entries(bake.folders)) {
        const said = emitMap(bake, Number(yearText), folder, (fileName, source) =>
          this.emitFile({ type: 'asset', fileName, source })
        )
        this.info(`${yearText}: ${said}`)
      }
    },
    closeBundle() {
      for (const [year, folder] of Object.entries(bake.folders))
        moveYearFiles(outDir, year, folder.map)
      // Only the maps published stay in the store: a retouched map's former version is let go.
      const published = Object.values(bake.folders).flatMap((folder) => [
        storeKey(folder.map),
        storeKey(folder.names),
      ])
      bake.store.keepOnly(new Set(published))
    },
  }
}

/**
 * Where a set of files came from, as the build says it.
 * @param baked - whether it was baked
 * @returns `baked` or `from the store`
 */
function whence(baked: boolean): string {
  return baked ? 'baked' : 'from the store'
}

/**
 * A map's files, from the store or baked and kept there, each emitted into its folder.
 * @param bake - the atlas's files, the store
 * @param year - the map's year
 * @param folder - its folders
 * @param emit - what emits a file into the build
 * @returns what is said of it: whether its map and its names were baked, and how long it took
 */
function emitMap(
  bake: MapFoldersBake,
  year: number,
  folder: MapFolder,
  emit: (fileName: string, source: Uint8Array) => void
): string {
  const started = performance.now()
  const map = storedOrBaked(
    bake.store,
    storeKey(folder.map),
    () => bakeYearMap(bake.paths, year).files
  )
  const names = storedOrBaked(
    bake.store,
    storeKey(folder.names),
    () => bakeYearNameFiles(bake.paths, year).files
  )
  for (const file of map.files) emit(placedIn(folder.map, year, file.path), file.bytes)
  for (const file of names.files) emit(placedIn(folder.names, year, file.path), file.bytes)
  return `map ${whence(map.baked)}, names ${whence(names.baked)} in ${String(Math.round(performance.now() - started))} ms`
}

/**
 * Move a year's own files, copied from the public folder, into its map's folder — its reference images left where they
 * are, which the site's assembly leaves out.
 * @param outDir - the build's folder
 * @param year - the year
 * @param folder - its map's folder
 */
export function moveYearFiles(outDir: string, year: string, folder: string): void {
  const from = join(outDir, YEARS_FOLDER, year)
  if (!existsSync(from))
    throw new Error(`[atlas] the build holds no ${YEARS_FOLDER}/${year}/ to place`)
  const to = join(outDir, folder)
  mkdirSync(to, { recursive: true })
  for (const name of readdirSync(from)) {
    if (!NOT_THE_MAP.test(name)) renameSync(join(from, name), join(to, name))
  }
}
