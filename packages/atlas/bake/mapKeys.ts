/**
 * **What a map's baked files are made from, as two fingerprints** (REPO-731, the dev, 2026-12-14: hundreds of maps — _« il
 * faut qu'on puisse mettre autant de cartes qu'on veut entre les siècles »_). The build paints only a map whose
 * fingerprint is new; the page reads each map's files under an address drawn from it, so a map not retouched keeps its
 * address and the reader's cache, from a publication to the next.
 *
 * **Two, not one**: a map's names are written from the content's export as well (a country is named by its territory,
 * ATLAS-448), which the historian makes often — one fingerprint would send every map again at each export. So:
 *
 * | fingerprint | made from | covers |
 * | --- | --- | --- |
 * | `map` | the year's three files, the manifest's frame, the land mask, the relief's sidecar and subdivision, the tiles' size, the palette's and the tribes' defaults, every baked format's version, {@link BAKE_VERSION} | its overlaps, bands, fills, the year settled, its image tiles |
 * | `names` | the same year files, frame and sidecar, the content's export, the names' face, settings and languages, the names' format, {@link BAKE_VERSION} | its names, one file a language |
 *
 * **{@link BAKE_VERSION} is raised by hand** whenever the code changes what a bake writes without changing a format's
 * version — a test paints the fixture year and fails, saying so, the day its output changes under the same version.
 */

import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

import { parseYearManifest } from '@europe-historical-atlas/core/data/yearManifest'
import { LOCALES } from '@europe-historical-atlas/core/i18n/locale'
import { BAKED_BANDS_VERSION } from '@europe-historical-atlas/core/pipeline/bakedBands'
import { BAKED_NAMES_VERSION } from '@europe-historical-atlas/core/pipeline/bakedNames'
import { BAKED_OVERLAPS_VERSION } from '@europe-historical-atlas/core/pipeline/bakedOverlaps'
import { BAKED_TILE_BANDS_VERSION } from '@europe-historical-atlas/core/pipeline/bakedTileBands'
import { BAKED_TILE_FILLS_VERSION } from '@europe-historical-atlas/core/pipeline/bakedTileFills'
import { IMAGE_TILES_VERSION } from '@europe-historical-atlas/core/pipeline/imageTiles'
import { READY_YEAR_VERSION } from '@europe-historical-atlas/core/pipeline/readyYear'
import { fingerprint } from '@europe-historical-atlas/core/utils/fingerprint'

import {
  DEFAULT_NAME_PARAMS,
  DEFAULT_POLITICAL_PARAMS,
  DEFAULT_TRIBE_PARAMS,
} from '../src/tunables/params'

import type { YearBakePaths } from './yearBake'

/**
 * The bake's own version: raised by hand when a bake writes other bytes for the same inputs and the same formats — a
 * fix in the painting, the cut, the names' placement. Every map is then baked again once.
 */
export const BAKE_VERSION = 1

/** A map's two fingerprints. */
export interface MapKeys {
  /** What its map's files are made from. */
  readonly map: string
  /** What its names are made from. */
  readonly names: string
}

/** The year's three files, as the Cartographer writes them. */
const YEAR_FILES = ['registry.json', 'polities.json', 'borders.json'] as const

/**
 * A file's bytes, as text for the fingerprint.
 * @param path - the file
 * @returns its bytes, base 64
 */
function bytesOf(path: string): string {
  return readFileSync(path).toString('base64')
}

/**
 * A map's two fingerprints, read from its files on disk.
 * @param paths - where the atlas's files stand
 * @param year - the map's year
 * @returns the fingerprints
 * @throws when one of the files they are made from is missing — the bake would fail on it too
 */
export function mapKeys(paths: YearBakePaths, year: number): MapKeys {
  const folder = resolve(paths.publicDir, 'years', String(year))
  const yearFiles = YEAR_FILES.map((file) => bytesOf(resolve(folder, file)))
  const sidecar = bytesOf(paths.heightmapMeta)
  // The frame every year is projected in — not the manifest's list of years, or adding a map would send every other
  // one again (review ARCH-001 of 2026-12-14).
  const frame = parseYearManifest(
    JSON.parse(readFileSync(resolve(paths.publicDir, 'years', 'index.json'), 'utf8')),
    '/years/index.json'
  ).bbox
  const map = fingerprint(
    JSON.stringify({
      bake: BAKE_VERSION,
      formats: [
        BAKED_OVERLAPS_VERSION,
        BAKED_BANDS_VERSION,
        BAKED_TILE_BANDS_VERSION,
        BAKED_TILE_FILLS_VERSION,
        READY_YEAR_VERSION,
        IMAGE_TILES_VERSION,
      ],
      yearFiles,
      sidecar,
      frame,
      land: [
        bytesOf(resolve(paths.publicDir, 'masks', 'europe-land.json')),
        bytesOf(resolve(paths.publicDir, 'masks', 'europe-land.bin')),
      ],
      grid: [paths.segments, paths.tileCells],
      palette: DEFAULT_POLITICAL_PARAMS,
      tribes: DEFAULT_TRIBE_PARAMS,
    })
  )
  const names = fingerprint(
    JSON.stringify({
      bake: BAKE_VERSION,
      format: BAKED_NAMES_VERSION,
      yearFiles,
      sidecar,
      frame,
      params: DEFAULT_NAME_PARAMS,
      locales: LOCALES,
      content: bytesOf(resolve(paths.publicDir, 'content', 'atlas.json')),
      face: bytesOf(paths.face),
    })
  )
  return { map, names }
}
