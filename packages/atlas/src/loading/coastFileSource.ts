/**
 * Where the land mask's coast traced by the build is read from (ATLAS-430, `bake/coastBake.ts`): one gzipped file in the
 * coast file's format (`core/data/coastFile`) under the atlas's base, inflated and read in ~10 ms. **None is not a
 * failure**: the dev server has none, and the worker traces it (`stages/coast.ts`).
 */

import { decodeCoast } from '@europe-historical-atlas/core/data/coastFile'
import { fetchWithin } from '@europe-historical-atlas/core/utils/fetchWithin'

import { inflatedBody } from './generatedFile'

import type { CoastlineSegment } from '@europe-historical-atlas/core/data/coastlineSource'
import type { FetchLike } from '@europe-historical-atlas/core/utils/fetchWithin'

/** The coast traced by the build, if the site has it. */
export interface CoastFileSource {
  /**
   * Read the coast.
   * @returns its segments, or `null` when the site holds none
   * @throws when the file is there but cannot be fetched, inflated or read
   */
  load: () => Promise<CoastlineSegment[] | null>
}

/** No file: the dev server's, and the tests'. */
export const NO_COAST_FILE: CoastFileSource = { load: () => Promise.resolve(null) }

/**
 * The coast under the atlas's base.
 * @param url - its address, `null` when the build wrote none
 * @param fetchFile - the transport; `fetchWithin` in the page
 * @param inflate - how the gzipped answer becomes the file's bytes; the page's `DecompressionStream`
 * @returns the source
 */
export function createFetchCoastFileSource(
  url: string | null,
  fetchFile: FetchLike = fetchWithin,
  inflate: (response: Response) => Promise<ArrayBuffer> = inflatedBody
): CoastFileSource {
  if (url === null) return NO_COAST_FILE
  return {
    async load() {
      const response = await fetchFile(url)
      if (!response.ok)
        throw new Error(`[atlas] the coast ${url} answered ${String(response.status)}`)
      return decodeCoast(new Uint8Array(await inflate(response)))
    },
  }
}
