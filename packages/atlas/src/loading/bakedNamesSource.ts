/**
 * Where a year's names placed at the build are read from (ATLAS-333) — `years/<year>/names.<locale>.json`, one per
 * language of the page (ATLAS-448), written by the
 * build into the site, never into the repository. **None is not a failure**: the dev server has none, and a year added
 * since the build has none; the page then places the names itself, as it always did.
 */

import { bakedNamesPath, readBakedNames } from '@europe-historical-atlas/core/pipeline/bakedNames'
import { fetchWithin } from '@europe-historical-atlas/core/utils/fetchWithin'

import { fetchBakedFile } from './bakedFile'

import type { Locale } from '@europe-historical-atlas/core/i18n/locale'
import type { BakedNames } from '@europe-historical-atlas/core/pipeline/bakedNames'
import type { FetchLike } from '@europe-historical-atlas/core/utils/fetchWithin'

/** A year's baked names, if the site has them. */
export interface BakedNamesSource {
  /**
   * Read a year's baked names, in a language.
   * @param year - the year
   * @param locale - the page's language
   * @returns its names and their key, or `null` when the site holds none for it
   * @throws when the file is there but cannot be read — the transport failed, or the file is not baked names
   */
  load: (year: number, locale: Locale) => Promise<BakedNames | null>
}

/**
 * The baked names under a folder of years.
 * @param yearsBase - the folder holding the year folders, e.g. `/years`
 * @param fetchFile - the transport; `fetchWithin` in the page
 * @returns the source
 */
export function createFetchBakedNamesSource(
  yearsBase: string,
  fetchFile: FetchLike = fetchWithin
): BakedNamesSource {
  return {
    load: (year, locale) =>
      fetchBakedFile(bakedNamesPath(yearsBase, year, locale), readBakedNames, fetchFile),
  }
}
