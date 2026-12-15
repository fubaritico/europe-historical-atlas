/**
 * Where the bare terrain baked by the build is read from (`bake/terrainImage.ts`): one WebP under the atlas's base,
 * decoded off the page's thread by `createImageBitmap`. **None is not a failure**: the dev server has none, and the
 * page bakes it in its worker, as every visit did before (`stages/bareTerrain.ts`).
 */

import { fetchWithin } from '@europe-historical-atlas/core/utils/fetchWithin'

import type { FetchLike } from '@europe-historical-atlas/core/utils/fetchWithin'

/** The bare terrain baked by the build, if the site has it. */
export interface BareTerrainSource {
  /**
   * Read and decode the picture.
   * @returns the picture, its rows south first, or `null` when the site holds none
   * @throws when the picture is there but cannot be fetched or decoded
   */
  load: () => Promise<ImageBitmap | null>
}

/** No picture: the dev server's, and the tests'. */
export const NO_BARE_TERRAIN: BareTerrainSource = { load: () => Promise.resolve(null) }

/**
 * Decode a picture as the page does.
 * @param blob - the file's bytes
 * @returns the decoded picture, untouched: no colour conversion, no premultiplication — the bake's pixels as written
 */
function decodePicture(blob: Blob): Promise<ImageBitmap> {
  return createImageBitmap(blob, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' })
}

/**
 * The bare terrain under the atlas's base.
 * @param url - its address, `null` when the build wrote none
 * @param fetchFile - the transport; `fetchWithin` in the page
 * @param decode - how the bytes become a picture; `createImageBitmap` in the page
 * @returns the source
 */
export function createFetchBareTerrainSource(
  url: string | null,
  fetchFile: FetchLike = fetchWithin,
  decode: (blob: Blob) => Promise<ImageBitmap> = decodePicture
): BareTerrainSource {
  if (url === null) return NO_BARE_TERRAIN
  return {
    async load() {
      const response = await fetchFile(url)
      if (!response.ok) {
        throw new Error(`[atlas] the bare terrain ${url} answered ${String(response.status)}`)
      }
      return decode(await response.blob())
    },
  }
}
