/**
 * Where a year's band distances filed by tile are read from (ATLAS-638) — `years/<year>/bands.tiles.bin`, written by
 * the build into the site and by `bake:year` for the dev server, never into the repository. What lets the tiles in
 * frame be laid before the rest of the year is cut (`files/plans/atlas/tiles.md`).
 *
 * **One behaviour, on the site and on the dev server** (the dev, 2026-12-05: *"the behaviour must be the same online
 * and locally … it must be shown on screen"*): a file that is missing, that does not arrive or that cannot be read
 * never fails the year — the worker measures, the map is shown, and the reader is told on screen that the generated
 * map is not up to date. So a read here never throws: what went wrong is said in the console and handed back as
 * `stale`, for the pipeline to tell on screen. This departs on purpose from `bakedBandsSource`, whose missing file
 * fails the year on the built site (2026-11-10).
 *
 * **The file is gzipped by the build** (`bake/bandsBake`), inflated here with the browser's `DecompressionStream`.
 */

import {
  bakedTileBandsPath,
  readBakedTileBands,
} from '@europe-historical-atlas/core/pipeline/bakedTileBands'
import { fetchWithin } from '@europe-historical-atlas/core/utils/fetchWithin'

import type { BakedTileBands } from '@europe-historical-atlas/core/pipeline/bakedTileBands'
import type { FillGrid } from '@europe-historical-atlas/core/pipeline/fillTriangles'
import type { FetchLike } from '@europe-historical-atlas/core/utils/fetchWithin'

/** What reading a year's distances by tile came to. */
export type TileBandsRead =
  /** The file, read. */
  | { readonly kind: 'file'; readonly bands: BakedTileBands }
  /**
   * No usable file: `missing` when the site holds none for the year (never generated, or the map was retouched since),
   * `unreadable` when it did not arrive or is not what the page reads. The worker measures; the reader is told.
   */
  | { readonly kind: 'stale'; readonly why: 'missing' | 'unreadable' }
  /** Nothing was asked: this composition measures every year, and says nothing of it — the tests', the panel's grid. */
  | { readonly kind: 'measured' }

/** A year's band distances by tile, as the build filed them. */
export interface BakedTileBandsSource {
  /**
   * Read a year's distances by tile. Never throws: a failure is `stale`, said in the console.
   * @param year - the year
   * @returns the file, or why there is none
   */
  load: (year: number) => Promise<TileBandsRead>
}

/** A source that reads nothing — the tests', and a composition that wants every year measured. */
export const MEASURED_TILE_BANDS: BakedTileBandsSource = {
  load: () => Promise.resolve({ kind: 'measured' }),
}

/**
 * A source reading every year's file, fetched under a folder of years.
 * @param yearsBase - the folder holding the year folders, e.g. `/years`
 * @param fetchFile - the transport; `fetchWithin` in the page
 * @returns the source
 */
export function createFetchBakedTileBandsSource(
  yearsBase: string,
  fetchFile: FetchLike = fetchWithin
): BakedTileBandsSource {
  return {
    async load(year) {
      const url = bakedTileBandsPath(yearsBase, year)
      try {
        const response = await fetchFile(url)
        if (response.status === 404) {
          console.warn(`[atlas] ${String(year)}: no bands filed by tile (${url}) — measured here.`)
          return { kind: 'stale', why: 'missing' }
        }
        if (!response.ok) throw new Error(`HTTP ${String(response.status)}`)
        if (response.body === null) throw new Error('no body')
        const inflated = response.body.pipeThrough(new DecompressionStream('gzip'))
        return {
          kind: 'file',
          bands: readBakedTileBands(await new Response(inflated).arrayBuffer(), url),
        }
      } catch (error: unknown) {
        // Decided by the dev (2026-12-05): never the year's failure — measured, and told on screen by the pipeline.
        console.error(`[atlas] ${String(year)}: ${url} could not be read — measured here.`, error)
        return { kind: 'stale', why: 'unreadable' }
      }
    },
  }
}

/**
 * A year's distances by tile, kept only when they were filed for the grid and the tiles the page lays by (ATLAS-598's
 * rule for `bands.bin`): the dev panel can change the relief's subdivision, and distances filed on another grid belong
 * to another cut — the worker then measures, said in the console, and nothing is told on screen: the map is not out of
 * date, the panel asked for another one. On the built site the two are always the same, the panel not being there.
 * @param read - what the source read
 * @param page - the grid the page cuts the fills on, and the cells along a side of its tiles
 * @param page.grid - the grid
 * @param page.tileCells - the cells along a tile's side
 * @param year - the year, named in what is said
 * @returns the read as it came, or `measured` when the file is for another grid or other tiles
 */
export function tileBandsOnGrid(
  read: TileBandsRead,
  page: { readonly grid: FillGrid; readonly tileCells: number },
  year: number
): TileBandsRead {
  if (read.kind !== 'file') return read
  const { grid, tileCells } = read.bands
  if (grid.segX === page.grid.segX && grid.segY === page.grid.segY && tileCells === page.tileCells)
    return read
  console.warn(
    `[atlas] ${String(year)}: its bands were filed by tiles of ${String(tileCells)} cells on a grid of ${String(grid.segX)} × ${String(grid.segY)}, the relief is cut on ${String(page.grid.segX)} × ${String(page.grid.segY)} in tiles of ${String(page.tileCells)} — measured here.`
  )
  return { kind: 'measured' }
}
