/**
 * **Where a map's files are, built** (REPO-731, `bake/mapFolders.ts`): the page asks for `years/<year>/<file>`, as on the
 * dev server, and this routes the request to the map's own folder — `maps/<year>-<fingerprint>/<file>` — or, for its
 * names, to their folder. One place, in the transport, so no source changes the way it names a file. A year the table
 * does not hold, the manifest, and anything else pass as asked: on the dev server the table is empty.
 */

import type { FetchLike } from '@europe-historical-atlas/core/utils/fetchWithin'

/** A map's two folders, under the atlas's base. */
export interface MapFolder {
  /** Its map's files. */
  readonly map: string
  /** Its names. */
  readonly names: string
}

/** Every map's folders, by year — `__MAP_FOLDERS__`, written by the build. */
export type MapFolderTable = Readonly<Record<string, MapFolder>>

/** A year's file, as the page asks for it under the base. */
const YEAR_FILE = /^years\/(\d+)\/(.+)$/

/** A file of a map's names. */
const NAMES_FILE = /^names\.[a-z]+\.json$/

/**
 * Where a file the page asks for is.
 * @param url - the address asked for
 * @param base - the atlas's base, ending in `/`
 * @param folders - the maps' folders
 * @returns the address to fetch
 */
export function mapFileUrl(url: string, base: string, folders: MapFolderTable): string {
  if (!url.startsWith(base)) return url
  const match = YEAR_FILE.exec(url.slice(base.length))
  const folder = match === null ? undefined : folders[match[1] ?? '']
  const file = match?.[2]
  if (folder === undefined || file === undefined) return url
  return `${base}${NAMES_FILE.test(file) ? folder.names : folder.map}/${file}`
}

/**
 * A transport that routes each map's files to their folders.
 * @param fetchFile - the transport underneath
 * @param base - the atlas's base, ending in `/`
 * @param folders - the maps' folders
 * @returns the transport
 */
export function routeMapFiles(
  fetchFile: FetchLike,
  base: string,
  folders: MapFolderTable
): FetchLike {
  return (input, init) =>
    fetchFile(typeof input === 'string' ? mapFileUrl(input, base, folders) : input, init)
}
