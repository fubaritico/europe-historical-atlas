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

import { createFetchBakedNamesSource } from './bakedNamesSource'
import { createFetchBakedOverlapsSource } from './bakedOverlapsSource'
import { createFetchBareTerrainSource } from './bareTerrainSource'
import { createFetchCoastFileSource } from './coastFileSource'
import { createFetchImageTilesSource } from './imageTilesSource'
import { routeMapFiles } from './mapRoutes'
import { COMPUTED_YEARS, createFetchReadyYearSource } from './readyYearSource'

import type { BakedNamesSource } from './bakedNamesSource'
import type { BakedOverlapsSource } from './bakedOverlapsSource'
import type { BareTerrainSource } from './bareTerrainSource'
import type { CoastFileSource } from './coastFileSource'
import type { ImageTilesSource } from './imageTilesSource'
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

/**
 * A file the build wrote, under the base.
 * @param path - its path from the base, `null` when the build wrote none
 * @returns its address, or `null`
 */
function underBase(path: string | null): string | null {
  return path === null ? null : `${BASE}${path}`
}

/**
 * How the physical files are read — the relief, the land mask, the rivers: **checked anew with the host at each visit**,
 * even when a copy is in the browser's cache and still fresh (Copilot's review of PR #5). Their names never change, and
 * a copy cached under the former header (a day's `max-age`) would lay the former frame's relief under the new frame's
 * years; the host's `no-cache` (`deploy/headers`) only governs what is cached from now on. A copy still current costs a
 * « not modified », nothing downloaded.
 */
const PHYSICAL_READ: RequestInit = { cache: 'no-cache' }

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
  /** The bare terrain baked by the build (`bake/terrainImage.ts`), `null` on the dev server. */
  bareTerrain: underBase(__STARTUP_FILES__.bareTerrain),
  /** The land mask's coast traced by the build (`bake/coastBake.ts`), `null` on the dev server. */
  coast: underBase(__STARTUP_FILES__.coast),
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
  /** The territories of a year. */
  regions: RegionSource
  /** The contribution's events. */
  content: ContentSource
  /** Each year's names placed at the build, when the site has them (ATLAS-333). */
  bakedNames: BakedNamesSource
  /** Each year's overlaps computed at the build, when the site has them (ATLAS-399). */
  bakedOverlaps: BakedOverlapsSource
  /**
   * Each year's image tiles, painted by the build and by `bake:year` (`files/plans/atlas/image-tiles.md`): what its
   * countries are laid from — a year without them is not shown (`imageTilesSource`).
   */
  imageTiles: ImageTilesSource
  /**
   * Each year settled and its tribes measured by the build (ATLAS-638), read alike on the site and on the dev server:
   * with it the worker neither settles the year nor measures its tribes. A missing file never fails the year
   * (`readyYearSource`).
   */
  readyYear: ReadyYearSource
  /**
   * The bare terrain baked by the build, laid at the startup instead of baked in the worker — when the site has it and
   * the page bakes under the defaults (`stages/bareTerrain.ts`).
   */
  bareTerrain: BareTerrainSource
  /**
   * The land mask's coast traced by the build, laid at the startup instead of traced — when the site has it and the
   * mask came (`stages/coast.ts`, ATLAS-430).
   */
  coast: CoastFileSource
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
    heightmap: createFetchHeightmapSource(ASSET_URLS.heightmap, PHYSICAL_READ),
    landMask: createFetchLandMaskSource(LAND_MASK_URL, PHYSICAL_READ),
    rivers: createFetchRiverSource(RIVERS_URL, PHYSICAL_READ),
    content: createFetchContentSource(ASSET_URLS.content),
    regions: createAuthoredYearSource({
      manifestUrl: ASSET_URLS.yearManifest,
      yearsBase: ASSET_URLS.years,
      fetchFile: MAP_FETCH,
    }),
    bakedNames: createFetchBakedNamesSource(ASSET_URLS.years, MAP_FETCH),
    bakedOverlaps: createFetchBakedOverlapsSource(ASSET_URLS.years, MAP_FETCH),
    imageTiles: imageTilesSource(),
    // None by default either (`readyYearSource`).
    readyYear: COMPUTED_YEARS,
    bareTerrain: createFetchBareTerrainSource(ASSET_URLS.bareTerrain),
    coast: createFetchCoastFileSource(ASSET_URLS.coast),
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
 * Where the years' image tiles come from: the files under the years' folder, routed to each map's folder on the built
 * site, on the dev server those `bake:year` painted.
 * @returns the source
 */
export function imageTilesSource(): ImageTilesSource {
  return createFetchImageTilesSource(ASSET_URLS.years, MAP_FETCH)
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
