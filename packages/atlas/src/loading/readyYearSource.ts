/**
 * Where a year settled and its tribes measured by the build are read from (ATLAS-638, the dev, 2026-12-05:
 * *"everything must be generated ahead"*) — `years/<year>/year.ready.bin`, written by the build into the site and by
 * `bake:year` for the dev server, never into the repository. With it the worker neither settles the year nor measures
 * its tribes.
 *
 * **The rule of the files filed by tile** (the dev, 2026-12-05): a file that is missing, that does not arrive or that
 * cannot be read never fails the year — the worker computes as before, the map is shown, and the reader is told on
 * screen that the generated map is not up to date. So a read here never throws.
 *
 * **The file is gzipped by the build** (`bake/readyBake`), inflated here with the browser's `DecompressionStream`.
 */

import { readReadyYear, readyYearPath } from '@europe-historical-atlas/core/pipeline/readyYear'
import { fetchWithin } from '@europe-historical-atlas/core/utils/fetchWithin'

import type { ReadyYear } from '@europe-historical-atlas/core/pipeline/readyYear'
import type { FetchLike } from '@europe-historical-atlas/core/utils/fetchWithin'

/** What reading a year prepared by the build came to. */
export type ReadyYearRead =
  /** The file, read. */
  | { readonly kind: 'file'; readonly ready: ReadyYear }
  /**
   * No usable file: `missing` when the site holds none for the year (never generated, or the map was retouched
   * since), `unreadable` when it did not arrive or is not what the page reads. The worker computes; the reader is told.
   */
  | { readonly kind: 'stale'; readonly why: 'missing' | 'unreadable' }
  /** Nothing was asked, or the file was computed under other settings: the worker computes, and nothing is told. */
  | { readonly kind: 'computed' }

/** A year settled and its tribes measured, as the build wrote them. */
export interface ReadyYearSource {
  /**
   * Read a year prepared by the build. Never throws: a failure is `stale`, said in the console.
   * @param year - the year
   * @returns the file, or why there is none
   */
  load: (year: number) => Promise<ReadyYearRead>
}

/** A source that reads nothing — the tests', and a composition that wants every year computed. */
export const COMPUTED_YEARS: ReadyYearSource = {
  load: () => Promise.resolve({ kind: 'computed' }),
}

/**
 * A source reading every year's file, fetched under a folder of years.
 * @param yearsBase - the folder holding the year folders, e.g. `/years`
 * @param fetchFile - the transport; `fetchWithin` in the page
 * @returns the source
 */
export function createFetchReadyYearSource(
  yearsBase: string,
  fetchFile: FetchLike = fetchWithin
): ReadyYearSource {
  return {
    async load(year) {
      const url = readyYearPath(yearsBase, year)
      try {
        const response = await fetchFile(url)
        if (response.status === 404) {
          console.warn(
            `[atlas] ${String(year)}: not prepared by the build (${url}) — computed here.`
          )
          return { kind: 'stale', why: 'missing' }
        }
        if (!response.ok) throw new Error(`HTTP ${String(response.status)}`)
        if (response.body === null) throw new Error('no body')
        const inflated = response.body.pipeThrough(new DecompressionStream('gzip'))
        return {
          kind: 'file',
          ready: readReadyYear(await new Response(inflated).arrayBuffer(), url),
        }
      } catch (error: unknown) {
        // Decided by the dev (2026-12-05): never the year's failure — computed here, and told on screen.
        console.error(`[atlas] ${String(year)}: ${url} could not be read — computed here.`, error)
        return { kind: 'stale', why: 'unreadable' }
      }
    },
  }
}

/**
 * A year prepared by the build, kept only when it was computed under what the page shows now: the year's files, the
 * palette, the grid and the tribes' settings (`readyYearStamp`) — and against the land mask, which the build always
 * holds: a page whose mask failed lays its coast on the elevation, and computes. Under anything else the worker
 * computes, said in the console, nothing told on screen: the panel asked for another map.
 * @param read - what the source read
 * @param page - the page's own stamp, and whether it holds the land mask
 * @param page.stamp - makes the stamp of what the page shows; called only for a file that came
 * @param page.hasLandMask - whether the land mask arrived
 * @param year - the year, named in what is said
 * @returns the read as it came, or `computed` for a file made under other settings
 */
export function readyYearOfPage(
  read: ReadyYearRead,
  page: { readonly stamp: () => string; readonly hasLandMask: boolean },
  year: number
): ReadyYearRead {
  if (read.kind !== 'file') return read
  if (page.hasLandMask && read.ready.stamp === page.stamp()) return read
  console.warn(
    `[atlas] ${String(year)}: prepared by the build under other settings, or the land mask is missing here — computed here.`
  )
  return { kind: 'computed' }
}
