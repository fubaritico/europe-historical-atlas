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
import { MEASURED_TILE_BANDS, createFetchBakedTileBandsSource } from './bakedTileBandsSource'
import { CUT_TILE_FILLS, createFetchBakedTileFillsSource } from './bakedTileFillsSource'
import { routeMapFiles } from './mapRoutes'
import { COMPUTED_YEARS, createFetchReadyYearSource } from './readyYearSource'

import type { BakedBandsSource } from './bakedBandsSource'
import type { BakedNamesSource } from './bakedNamesSource'
import type { BakedOverlapsSource } from './bakedOverlapsSource'
import type { BakedTileBandsSource } from './bakedTileBandsSource'
import type { BakedTileFillsSource } from './bakedTileFillsSource'
import type { ReadyYearSource } from './readyYearSource'
import type { ContentSource } from '@europe-historical-atlas/core/data/contentSource'
import type { HeightmapSource } from '@europe-historical-atlas/core/data/heightmap'
import type { LandMaskSource } from '@europe-historical-atlas/core/data/landMask'
import type { RegionSource } from '@europe-historical-atlas/core/data/regionSource'
import type { RiverSource } from '@europe-historical-atlas/core/data/riverSource'

/**
 * Where the atlas is served from, ending in `/` — Vite's `base` (`vite.config.ts`): `/` on the dev server, `/atlas/` on
 * the site (ATLAS-615, `files/plans/atlas/site-routing.md`). Every payload is read from under it, never from the root.
 */
const BASE = import.meta.env.BASE_URL

/** Where every payload of the map is read, under the base. */
export const ASSET_URLS = {
  /** The elevation grid. */
  heightmap: `${BASE}heightmaps/europe-dem-z6-1920`,
  /** Which cells are land — named in a refusal when its frame is not the relief's. */
  landMask: `${BASE}masks/europe-land`,
  /** The river centrelines — named in a refusal when they cover other ground. */
  rivers: `${BASE}rivers/europe-rivers.json`,
  /** The contribution's export: the events pinned on the map (CMS-223, CMS-224). */
  content: `${BASE}content/atlas.json`,
  /**
   * Where the years drawn in the Cartographer are asked for, one folder each — built, each map's files are in a folder of
   * their own, which {@link MAP_FETCH} routes them to (`bake/mapFolders.ts`, REPO-731).
   */
  years: `${BASE}years`,
  /** The list of the years drawn in the Cartographer, which decides how a year is read — read anew at each visit. */
  yearManifest: `${BASE}years/index.json`,
} as const

/**
 * The transport of a map's files: each routed to its map's folder, built — the table written by the build into the
 * script, empty on the dev server (`loading/mapRoutes.ts`).
 */
export const MAP_FETCH = routeMapFiles(fetchWithin, BASE, __MAP_FOLDERS__)

/** {@link ASSET_URLS}' land mask, named in a refusal when its frame is not the relief's. */
export const LAND_MASK_URL = ASSET_URLS.landMask
/** {@link ASSET_URLS}' rivers, named in a refusal when they cover other ground. */
export const RIVERS_URL = ASSET_URLS.rivers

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
  /**
   * Each year's band distances filed by tile (ATLAS-638), read alike on the site and on the dev server — what lays the
   * tiles in frame first. A missing file never fails the year (`bakedTileBandsSource`).
   */
  bakedTileBands: BakedTileBandsSource
  /**
   * Each year's fills written by the build ready to lay, by tile (ATLAS-638), read alike on the site and on the dev
   * server: with them nothing of a year's fills is cut or measured here. A missing file never fails the year
   * (`bakedTileFillsSource`).
   */
  bakedTileFills: BakedTileFillsSource
  /**
   * Each year settled and its tribes measured by the build (ATLAS-638), read alike on the site and on the dev server:
   * with it the worker neither settles the year nor measures its tribes. A missing file never fails the year
   * (`readyYearSource`).
   */
  readyYear: ReadyYearSource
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
    heightmap: createFetchHeightmapSource(ASSET_URLS.heightmap),
    landMask: createFetchLandMaskSource(LAND_MASK_URL),
    rivers: createFetchRiverSource(RIVERS_URL),
    content: createFetchContentSource(ASSET_URLS.content),
    regions: createAuthoredYearSource({
      manifestUrl: ASSET_URLS.yearManifest,
      yearsBase: ASSET_URLS.years,
      fetchFile: MAP_FETCH,
    }),
    bakedNames: createFetchBakedNamesSource(ASSET_URLS.years, MAP_FETCH),
    bakedOverlaps: createFetchBakedOverlapsSource(ASSET_URLS.years, MAP_FETCH),
    // None by default — the dev server's and the tests' — the built site's chosen by the composition root (`bandsSource`).
    bakedBands: MEASURED_BANDS,
    // None by default either: the composition root hands the real one (`tileBandsSource`), the tests their own.
    bakedTileBands: MEASURED_TILE_BANDS,
    // None by default either (`tileFillsSource`).
    bakedTileFills: CUT_TILE_FILLS,
    // None by default either (`readyYearSource`).
    readyYear: COMPUTED_YEARS,
  }
}

/**
 * Where the years settled by the build come from (ATLAS-638): the files under the years' folder, on the built site and
 * on the dev server alike.
 * @returns the source
 */
export function preparedYearsSource(): ReadyYearSource {
  return createFetchReadyYearSource(ASSET_URLS.years, MAP_FETCH)
}

/**
 * Where the fills written ready to lay come from (ATLAS-638): the files under the years' folder, on the built site and
 * on the dev server alike.
 * @returns the source
 */
export function tileFillsSource(): BakedTileFillsSource {
  return createFetchBakedTileFillsSource(ASSET_URLS.years, MAP_FETCH)
}

/**
 * Where the band distances filed by tile come from (ATLAS-638): the files under the years' folder, on the built site
 * and on the dev server alike (the dev, 2026-12-05).
 * @returns the source
 */
export function tileBandsSource(): BakedTileBandsSource {
  return createFetchBakedTileBandsSource(ASSET_URLS.years, MAP_FETCH)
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
  return createFetchBakedBandsSource(ASSET_URLS.years, MAP_FETCH, built ? 'fail' : 'measure')
}

/**
 * The years drawn in the Cartographer, in order — what the century selector offers (ATLAS-522).
 * @returns the years of `years/index.json`, ascending
 * @throws an asset error under `yearRegistry` when the manifest cannot be fetched or read
 */
export async function fetchAuthoredYears(): Promise<number[]> {
  const manifest = await readYearManifest(ASSET_URLS.yearManifest)
  return [...manifest.years].sort((a, b) => a - b)
}
