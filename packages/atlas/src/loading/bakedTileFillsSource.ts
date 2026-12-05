/**
 * Where a year's fills written by the build, tile by tile, are read from (ATLAS-638, the dev, 2026-12-05:
 * *"everything must be generated ahead … every tile must exist already"*) — `years/<year>/fills.tiles.bin`, written
 * by the build into the site and by `bake:year` for the dev server, never into the repository. With it the page cuts
 * nothing and measures nothing for a year's fills.
 *
 * **The rule of the bands filed by tile** (`bakedTileBandsSource`, the dev, 2026-12-05): a file that is missing, that
 * does not arrive or that cannot be read never fails the year — the worker cuts as before, the map is shown, and the
 * reader is told on screen that the generated map is not up to date. So a read here never throws.
 *
 * **Each tile's block is gzipped alone by the build** (`bake/bandsBake`), inflated here with the browser's
 * `DecompressionStream`, only for the tiles laid.
 */

import {
  bakedTileFillsPath,
  readBakedTileFills,
} from '@europe-historical-atlas/core/pipeline/bakedTileFills'
import { fetchWithin } from '@europe-historical-atlas/core/utils/fetchWithin'

import type { BakedTileFills } from '@europe-historical-atlas/core/pipeline/bakedTileFills'
import type { ReadyTiles } from '@europe-historical-atlas/core/pipeline/fillBuffers'
import type { FillGrid } from '@europe-historical-atlas/core/pipeline/fillTriangles'
import type { FetchLike } from '@europe-historical-atlas/core/utils/fetchWithin'

/** What reading a year's fills by tile came to. */
export type TileFillsRead =
  /** The file, read. */
  | { readonly kind: 'file'; readonly fills: BakedTileFills }
  /**
   * No usable file: `missing` when the site holds none for the year, `unreadable` when it did not arrive or is not
   * what the page reads, `other` when it was written for another state of the map. The worker cuts; the reader is told.
   */
  | { readonly kind: 'stale'; readonly why: 'missing' | 'unreadable' | 'other' }
  /** Nothing was asked: this composition cuts every year, and says nothing of it — the tests', the panel's grid. */
  | { readonly kind: 'cut' }

/** A year's fills by tile, as the build wrote them. */
export interface BakedTileFillsSource {
  /**
   * Read a year's fills by tile. Never throws: a failure is `stale`, said in the console.
   * @param year - the year
   * @returns the file, or why there is none
   */
  load: (year: number) => Promise<TileFillsRead>
}

/** A source that reads nothing — the tests', and a composition that wants every year cut. */
export const CUT_TILE_FILLS: BakedTileFillsSource = {
  load: () => Promise.resolve({ kind: 'cut' }),
}

/**
 * A source reading every year's file, fetched under a folder of years.
 * @param yearsBase - the folder holding the year folders, e.g. `/years`
 * @param fetchFile - the transport; `fetchWithin` in the page
 * @returns the source
 */
export function createFetchBakedTileFillsSource(
  yearsBase: string,
  fetchFile: FetchLike = fetchWithin
): BakedTileFillsSource {
  return {
    async load(year) {
      const url = bakedTileFillsPath(yearsBase, year)
      try {
        const response = await fetchFile(url)
        if (response.status === 404) {
          console.warn(`[atlas] ${String(year)}: no fills written ahead (${url}) — cut here.`)
          return { kind: 'stale', why: 'missing' }
        }
        if (!response.ok) throw new Error(`HTTP ${String(response.status)}`)
        return { kind: 'file', fills: readBakedTileFills(await response.arrayBuffer(), url) }
      } catch (error: unknown) {
        // Decided by the dev (2026-12-05): never the year's failure — cut here, and told on screen by the pipeline.
        console.error(`[atlas] ${String(year)}: ${url} could not be read — cut here.`, error)
        return { kind: 'stale', why: 'unreadable' }
      }
    },
  }
}

/**
 * A year's fills by tile, kept only when they were written for the very map the page shows: the same grid and tiles
 * — the dev panel can change the relief's subdivision, and the worker then cuts, said in the console, nothing told on
 * screen: the map is not out of date, the panel asked for another one — and the same year's key: fills written for
 * another state of the map are `stale`, and the reader is told.
 * @param read - what the source read
 * @param page - the grid the page lays the fills on, the cells along a side of its tiles, and the year's key
 * @param page.grid - the grid
 * @param page.tileCells - the cells along a tile's side
 * @param page.key - the key of the year the page shows (`overlapsKey`)
 * @param page.regions - how many regions the year holds
 * @param year - the year, named in what is said
 * @returns the read as it came, `cut` for another grid, `stale` for another state of the map
 */
export function tileFillsOfYear(
  read: TileFillsRead,
  page: {
    readonly grid: FillGrid
    readonly tileCells: number
    readonly key: string
    readonly regions: number
  },
  year: number
): TileFillsRead {
  if (read.kind !== 'file') return read
  const { grid, tileCells, key, banded } = read.fills
  if (
    grid.segX !== page.grid.segX ||
    grid.segY !== page.grid.segY ||
    tileCells !== page.tileCells
  ) {
    console.warn(
      `[atlas] ${String(year)}: its fills were written by tiles of ${String(tileCells)} cells on a grid of ${String(grid.segX)} × ${String(grid.segY)}, the relief is cut on ${String(page.grid.segX)} × ${String(page.grid.segY)} in tiles of ${String(page.tileCells)} — cut here.`
    )
    return { kind: 'cut' }
  }
  if (key !== page.key || banded.length !== page.regions) {
    console.warn(
      `[atlas] ${String(year)}: its fills were written for another state of the map — cut here.`
    )
    return { kind: 'stale', why: 'other' }
  }
  return read
}

/**
 * Inflate a tile's block as the build gzipped it.
 * @param block - the block's bytes; `null` for a tile the build found empty
 * @returns the block inflated, in a buffer of its own; `null` for an empty tile
 * @throws when the bytes are not gzipped, or the browser gives the block no stream
 */
async function inflated(block: Uint8Array | null): Promise<ArrayBuffer | null> {
  if (block === null) return null
  // A copy of the block's bytes: the stream reads a buffer of its own, never the file's.
  const body = new Response(block.slice()).body
  if (body === null) throw new Error('a block with no body to inflate')
  return new Response(body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
}

/**
 * Some tiles of a year's file, inflated, ready to hand to the worker.
 * @param fills - the year's file
 * @param tiles - the tiles to lay
 * @returns their blocks in the tiles' order, with what they are read with
 * @throws when a tile is not one of the file's, or a block does not inflate
 */
export async function readyTilesOf(
  fills: BakedTileFills,
  tiles: readonly number[]
): Promise<ReadyTiles> {
  const blocks = await Promise.all(tiles.map((tile) => inflated(fills.block(tile))))
  return { blocks, banded: fills.banded, levels: fills.levels }
}
