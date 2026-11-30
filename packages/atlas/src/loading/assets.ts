/**
 * Where the map's files live, and the ports that fetch them — the real ones, which a test replaces one at a time.
 */

import { createFetchContentSource } from '@europe-historical-atlas/core/data/contentSource'
import { createFetchHeightmapSource } from '@europe-historical-atlas/core/data/heightmap'
import { createFetchLandMaskSource } from '@europe-historical-atlas/core/data/landMask'
import { createFetchRiverSource } from '@europe-historical-atlas/core/data/riverSource'
import {
  createAuthoredYearSource,
  readYearManifest,
} from '@europe-historical-atlas/core/data/yearManifest'
import { fetchWithin } from '@europe-historical-atlas/core/utils/fetchWithin'

import { MEASURED_BANDS, createFetchBakedBandsSource } from './bakedBandsSource'
import { createFetchBakedNamesSource } from './bakedNamesSource'
import { createFetchBakedOverlapsSource } from './bakedOverlapsSource'

import type { BakedBandsSource } from './bakedBandsSource'
import type { BakedNamesSource } from './bakedNamesSource'
import type { BakedOverlapsSource } from './bakedOverlapsSource'
import type { ContentSource } from '@europe-historical-atlas/core/data/contentSource'
import type { HeightmapSource } from '@europe-historical-atlas/core/data/heightmap'
import type { LandMaskSource } from '@europe-historical-atlas/core/data/landMask'
import type { RegionSource } from '@europe-historical-atlas/core/data/regionSource'
import type { RiverSource } from '@europe-historical-atlas/core/data/riverSource'

/** The elevation grid. */
const HEIGHTMAP_URL = '/heightmaps/europe-dem-z6-1920'
/** Which cells are land — named in a refusal when its frame is not the relief's. */
export const LAND_MASK_URL = '/masks/europe-land'
/** The river centrelines — named in a refusal when they cover other ground. */
export const RIVERS_URL = '/rivers/europe-rivers.json'

/** The contribution's export: the events pinned on the map (CMS-223, CMS-224). */
const CONTENT_URL = '/content/atlas.json'
/** Where the years drawn in the Cartographer are, one folder each. */
const YEARS_BASE = '/years'
/** The list of the years drawn in the Cartographer, which decides how a year is read. */
const YEAR_MANIFEST_URL = '/years/index.json'

/** Where the map's five payloads come from. */
export interface MapAssetSources {
  /** The elevation grid. */
  heightmap: HeightmapSource
  /** Which cells are land. */
  landMask: LandMaskSource
  /** The river centrelines. */
  rivers: RiverSource
  /** The polities of a year. */
  regions: RegionSource
  /** The contribution's events. */
  content: ContentSource
  /** Each year's names placed at the build, when the site has them (ATLAS-333). */
  bakedNames: BakedNamesSource
  /** Each year's overlaps computed at the build, when the site has them (ATLAS-399). */
  bakedOverlaps: BakedOverlapsSource
  /** Each year's band distances measured at the build (ATLAS-407) — read on the built site, none on the dev server. */
  bakedBands: BakedBandsSource
}

/**
 * The real sources, fetched from the public directory.
 *
 * A function rather than a constant so nothing is created until a pipeline asks, and so a test that
 * replaces one port still gets working implementations of the other four.
 *
 * **Years are read from the Cartographer's format**, the ones its manifest lists; a year it does not list has no
 * map, and asking for it is an error (ATLAS-373) — the manifest says so, rather than a 404, which a hiccupping
 * server answers too.
 * @returns the five ports
 */
export function createFetchAssets(): MapAssetSources {
  return {
    heightmap: createFetchHeightmapSource(HEIGHTMAP_URL),
    landMask: createFetchLandMaskSource(LAND_MASK_URL),
    rivers: createFetchRiverSource(RIVERS_URL),
    content: createFetchContentSource(CONTENT_URL),
    regions: createAuthoredYearSource({
      manifestUrl: YEAR_MANIFEST_URL,
      yearsBase: YEARS_BASE,
    }),
    bakedNames: createFetchBakedNamesSource(YEARS_BASE),
    bakedOverlaps: createFetchBakedOverlapsSource(YEARS_BASE),
    // None by default — the dev server's and the tests' — the built site's chosen by the composition root (`bandsSource`).
    bakedBands: MEASURED_BANDS,
  }
}

/**
 * Where the band distances come from (ATLAS-407): the build's files on the built site, where a file that does not
 * arrive fails the year (the dev, 2026-11-10); on the dev server, the files of a year baked ahead (ATLAS-598, the dev,
 * 2026-11-29), the worker measuring a year that has none. The composition root says which, from Vite's
 * `import.meta.env.DEV`.
 * @param built - whether the page runs from the site's build
 * @returns the source
 */
export function bandsSource(built: boolean): BakedBandsSource {
  return createFetchBakedBandsSource(YEARS_BASE, fetchWithin, built ? 'fail' : 'measure')
}

/**
 * The years drawn in the Cartographer, in order — what the year switch offers (ATLAS-333, temporary).
 * @returns the years of `years/index.json`, ascending
 * @throws an asset error under `yearRegistry` when the manifest cannot be fetched or read
 */
export async function fetchAuthoredYears(): Promise<number[]> {
  const manifest = await readYearManifest(YEAR_MANIFEST_URL)
  return [...manifest.years].sort((a, b) => a - b)
}
