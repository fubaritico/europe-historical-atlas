/**
 * Where a year's band distances measured at the build are read from (ATLAS-407) — `years/<year>/bands.bin`, written by
 * the build into the site, never into the repository.
 *
 * **Two sources, chosen by the composition root.** The built site always has the file (the dev, 2026-11-10: _"why would
 * the file be missing?"_): it reads it, and a file that does not arrive is the year's failure like any of its files.
 * **The dev server has it when the year was baked ahead and not retouched since** (ATLAS-598, the dev, 2026-11-29:
 * `bake:year`, served by `bake/bakedYearsServe`): it reads it then, and where the server holds none the worker measures,
 * as before — said in the console.
 *
 * **The file is gzipped by the build** (`bake/bandsBake`): the host serves a `.bin` uncompressed, so the page inflates it
 * itself, with the browser's `DecompressionStream`.
 */

import { bakedBandsPath, readBakedBands } from '@europe-historical-atlas/core/pipeline/bakedBands'
import { fetchWithin } from '@europe-historical-atlas/core/utils/fetchWithin'

import type { BakedBands } from '@europe-historical-atlas/core/pipeline/bakedBands'
import type { FillGrid } from '@europe-historical-atlas/core/pipeline/fillTriangles'
import type { FetchLike } from '@europe-historical-atlas/core/utils/fetchWithin'

/** A year's band distances, as the build measured them. */
export interface BakedBandsSource {
  /**
   * Read a year's distances.
   * @param year - the year
   * @returns its distances, or `null` where nothing is baked and the worker measures (the dev server)
   * @throws when the file cannot be fetched or read — on the built site, the year's failure
   */
  load: (year: number) => Promise<BakedBands | null>
}

/** A source with nothing baked — the tests', and a composition that wants every year measured. */
export const MEASURED_BANDS: BakedBandsSource = { load: () => Promise.resolve(null) }

/** What a source does where the site holds no file for a year. */
export type MissingBands =
  /** The built site: the file is always there, so its absence is the year's failure. */
  | 'fail'
  /** The dev server: the year was not baked ahead, or was retouched since — the worker measures, said in the console. */
  | 'measure'

/**
 * A source reading every year's file, fetched under a folder of years.
 * @param yearsBase - the folder holding the year folders, e.g. `/years`
 * @param fetchFile - the transport; `fetchWithin` in the page
 * @param missing - what a year with no file comes to; the built site's failure by default
 * @returns the source
 */
export function createFetchBakedBandsSource(
  yearsBase: string,
  fetchFile: FetchLike = fetchWithin,
  missing: MissingBands = 'fail'
): BakedBandsSource {
  return {
    async load(year) {
      const url = bakedBandsPath(yearsBase, year)
      const response = await fetchFile(url)
      if (missing === 'measure' && response.status === 404) {
        console.warn(`[atlas] ${String(year)}: no bands measured ahead — measured here.`)
        return null
      }
      if (!response.ok) throw new Error(`${url}: HTTP ${String(response.status)}`)
      if (response.body === null) throw new Error(`${url}: no body`)
      const inflated = response.body.pipeThrough(new DecompressionStream('gzip'))
      return readBakedBands(await new Response(inflated).arrayBuffer(), url)
    },
  }
}

/**
 * A year's baked distances, kept only when they were measured on the grid the page cuts on (ATLAS-598): the dev panel
 * can change the relief's subdivision, and distances measured on another grid belong to another cut — the worker then
 * measures, said in the console. On the built site the two are always the same grid, the panel not being there.
 * @param baked - the distances read, or `null` when there are none
 * @param grid - the grid the page cuts the fills on
 * @param year - the year, named in what is said
 * @returns the distances when their grid is the page's; `null` otherwise
 */
export function bandsOnGrid(
  baked: BakedBands | null,
  grid: FillGrid,
  year: number
): BakedBands | null {
  if (baked === null) return null
  if (baked.grid.segX === grid.segX && baked.grid.segY === grid.segY) return baked
  console.warn(
    `[atlas] ${String(year)}: its bands were measured ahead on a grid of ${String(baked.grid.segX)} × ${String(baked.grid.segY)}, the relief is cut on ${String(grid.segX)} × ${String(grid.segY)} — measured here.`
  )
  return null
}
