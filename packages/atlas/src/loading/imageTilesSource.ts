/**
 * **Where a map's image tiles are read from** (`files/plans/atlas/image-tiles.md`): `years/<year>/tiles.json` and
 * `years/<year>/tiles/<tier>/<tx>-<ty>.png`, painted by the build into the site and by `bake:year` — or the
 * Cartographer's « Générer la texture » — for the dev server, which serves them only while they are newer than the map
 * (`bake/bakedYearsServe`).
 *
 * **A map without its tiles is not shown** (the dev, 2026-12-14): the page does not paint them — the description that
 * does not come fails the year, its message naming the command that paints them. A tile that does not come is the
 * fetcher's to try again (`scene/political/imageTiles/tileFetcher`): this only says whether it was the network or the
 * file.
 */

import { assetError, httpError } from '@europe-historical-atlas/core/data/assetError'
import {
  imageTilePath,
  imageTilesPath,
  readImageTilesMeta,
} from '@europe-historical-atlas/core/pipeline/imageTiles'

import { TileLoadError } from '../scene/political/imageTiles/tileFetcher'

import type { TileImage } from '../scene/political/imageTiles/tileCache'
import type { TileAt } from '../scene/political/imageTiles/tileFrame'
import type { ImageTilesMeta } from '@europe-historical-atlas/core/pipeline/imageTiles'
import type { FetchLike } from '@europe-historical-atlas/core/utils/fetchWithin'

/** A map's image tiles. */
export interface ImageTilesSource {
  /**
   * Read a year's tiles' description.
   * @param year - the year
   * @returns the description
   * @throws when it is missing — the map not painted, or painted before its last change, irreversible — when the host
   *   fails to serve it, a `transport` asset error, recoverable — or when it cannot be read
   */
  readonly meta: (year: number) => Promise<ImageTilesMeta>
  /**
   * Read one tile.
   * @param year - the year
   * @param at - the tile
   * @returns the tile, decoded by the browser
   * @throws a `TileLoadError`: `network` when it may come on another try, `unreadable` when the file is missing or wrong
   */
  readonly tile: (year: number, at: TileAt) => Promise<TileImage>
}

/**
 * Whether a response holds no such file: a 404, or the dev server's own page for a path it does not hold.
 * @param response - the response
 * @param type - the content type the file has
 * @returns `true` when the file is not there
 */
function noFile(response: Response, type: string): boolean {
  return (
    response.status === 404 ||
    (response.ok && !(response.headers.get('content-type') ?? '').includes(type))
  )
}

/**
 * The message of a map whose tiles are not there.
 * @param year - the year
 * @returns the message, naming the command that paints them
 */
export function missingTilesMessage(year: number): string {
  return `the map of ${String(year)} has no image tiles, or older than the map — paint them: pnpm bake:year ${String(year)}, or « Générer la texture » in the Cartographer`
}

/**
 * How a tile's picture is decoded: by the browser, into a picture ready for the GPU — nothing multiplied, no colour
 * conversion (the build's tiles carry data, not colour).
 * @param picture - the PNG's bytes
 * @returns the decoded tile
 */
export type TileDecode = (picture: Blob) => Promise<TileImage>

/**
 * The browser's own decoder — off the page's thread, no copy in the page.
 * @param picture - the PNG's bytes
 * @returns the decoded tile
 */
export const browserDecode: TileDecode = (picture) =>
  createImageBitmap(picture, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' })

/**
 * Read one tile.
 * @param url - where it is
 * @param fetchFile - the transport
 * @param decode - how its picture is decoded
 * @returns the tile, decoded
 * @throws a `TileLoadError`
 */
async function readTile(url: string, fetchFile: FetchLike, decode: TileDecode): Promise<TileImage> {
  let response: Response
  try {
    response = await fetchFile(url)
  } catch (error: unknown) {
    throw new TileLoadError('network', `${url}: not fetched`, error)
  }
  if (noFile(response, 'png')) throw new TileLoadError('unreadable', `${url}: no such tile`)
  if (!response.ok) throw new TileLoadError('network', `${url}: HTTP ${String(response.status)}`)
  let picture: Blob
  try {
    picture = await response.blob()
  } catch (error: unknown) {
    throw new TileLoadError('network', `${url}: cut off`, error)
  }
  try {
    return await decode(picture)
  } catch (error: unknown) {
    throw new TileLoadError('unreadable', `${url}: not a tile`, error)
  }
}

/**
 * The image tiles under a folder of years.
 * @param yearsBase - the folder holding the year folders, e.g. `/atlas/years`
 * @param fetchFile - the transport — the maps' (`MAP_FETCH`), which routes each file to its map's folder
 * @param decode - how a tile's picture is decoded: the browser's, unless a test hands its own
 * @returns the source
 */
export function createFetchImageTilesSource(
  yearsBase: string,
  fetchFile: FetchLike,
  decode: TileDecode = browserDecode
): ImageTilesSource {
  return {
    meta: async (year) => {
      const url = imageTilesPath(yearsBase, year)
      const response = await fetchFile(url)
      if (noFile(response, 'json')) throw new Error(missingTilesMessage(year))
      // The host failed to serve it: a transport failure, recoverable as any of the year's files (review QUAL-001).
      if (!response.ok) throw httpError('regions', url, response.status)
      let body: unknown
      try {
        body = await response.json()
      } catch {
        // A body that is not JSON: the file is wrong, named, never retried.
        throw assetError('regions', 'schema', url, 'not JSON')
      }
      return readImageTilesMeta(body, url)
    },
    tile: (year, [tier, tx, ty]) =>
      readTile(imageTilePath(yearsBase, year, { tier, tx, ty }), fetchFile, decode),
  }
}
