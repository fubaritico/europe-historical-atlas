/**
 * **A year settled and its tribes measured at the build** (ATLAS-638, the dev, 2026-12-05: *"everything must be
 * generated ahead"*): the very computations the worker runs at a change of map — `settleAuthoredYear`, then
 * `tribePatches` on the tribes it coloured — run here once, on the year as the page reads it and under the page's
 * defaults, and written as `years/<year>/year.ready.bin` (`core/pipeline/readyYear`).
 *
 * **Under the page's own defaults**, the ones its stamp is made of: the automatic palette, the relief's default
 * subdivision, the tribes' reach and spill. A page whose panel changed one of them computes, as before.
 *
 * **The land is the mask's**: the build reads the land mask the page loads. A page whose mask failed to arrive lays
 * its coast on the elevation instead, and must not read this file — the page's side says so (`readyYearSource`).
 *
 * Gzipped here, by the build: the host serves a `.bin` as it is, uncompressed (checked on the site, 2026-11-10).
 */

import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { gzipSync } from 'node:zlib'

import {
  createPackedLandMask,
  parseLandMaskMeta,
} from '@europe-historical-atlas/core/data/landMask'
import { overlapsKey } from '@europe-historical-atlas/core/pipeline/bakedOverlaps'
import { encodeReadyYear, readyYearStamp } from '@europe-historical-atlas/core/pipeline/readyYear'
import { settleAuthoredYear } from '@europe-historical-atlas/core/pipeline/settleYear'
import { tribePatches } from '@europe-historical-atlas/core/pipeline/tribePatches'

import {
  DEFAULT_POLITICAL_PARAMS,
  DEFAULT_TRIBE_PARAMS,
  politicalPalette,
  tribeCutOf,
} from '../src/tunables/params'

import { bakeYearOverlaps } from './bakeYearOverlaps'
import { readJson, readYearOnDisk } from './yearOnDisk'

import type { LandMask } from '@europe-historical-atlas/core/data/landMask'
import type { GeoBounds } from '@europe-historical-atlas/core/geo/mercator'
import type { BakedOverlaps } from '@europe-historical-atlas/core/pipeline/bakedOverlaps'
import type { FillGrid } from '@europe-historical-atlas/core/pipeline/fillTriangles'

/** The land mask's path under the public folder, without its extension — the page's `ASSET_URLS.landMask`. */
const LAND_MASK = 'masks/europe-land'

/** The tribes' settings the page reads by default — made by the page's own function (`tribeCutOf`). */
export const DEFAULT_TRIBE_CUT = tribeCutOf(DEFAULT_TRIBE_PARAMS)

/**
 * The land mask, read from the public folder as the page fetches it.
 * @param publicDir - the atlas's public folder
 * @returns the mask
 * @throws when its files are missing or are not a land mask
 */
export function landMaskOnDisk(publicDir: string): LandMask {
  const base = resolve(publicDir, LAND_MASK)
  const meta = parseLandMaskMeta(readJson(`${base}.json`), `${base}.json`)
  return createPackedLandMask(meta, new Uint8Array(readFileSync(`${base}.bin`)))
}

/**
 * A year settled and its tribes measured, as the worker would, written ready to read.
 * @param publicDir - the atlas's public folder, holding `years/` and the land mask
 * @param year - the year
 * @param frame - the manifest's frame and the relief's grid
 * @param frame.bbox - the manifest's frame
 * @param frame.grid - the grid the tribes are cut on
 * @param overlaps - the year's overlaps when the caller has computed them already (`bake:year`); computed here otherwise
 * @returns the file's bytes, gzipped
 * @throws when the year or the mask does not read, or the year cannot be settled — the page would refuse it too
 */
export function bakeReadyYear(
  publicDir: string,
  year: number,
  frame: { bbox: GeoBounds; grid: FillGrid },
  overlaps?: BakedOverlaps
): Uint8Array {
  const { regions, authored } = readYearOnDisk(resolve(publicDir, 'years'), year, frame.bbox)
  const mask = landMaskOnDisk(publicDir)
  const palette = politicalPalette(DEFAULT_POLITICAL_PARAMS)
  const settled = settleAuthoredYear(
    {
      year: authored.year,
      bbox: authored.bbox,
      regions,
      palette,
      // The overlaps the build already computed for this year, or computed here once: the settling takes them when
      // their key is the year's, and computes them itself otherwise.
      baked: overlaps ?? bakeYearOverlaps(authored.year),
    },
    mask
  )
  const tribes = tribePatches(settled.tribes, {
    claims: regions,
    land: mask,
    bounds: authored.bbox,
    grid: frame.grid,
    ...DEFAULT_TRIBE_CUT,
  })
  const stamp = readyYearStamp({
    key: overlapsKey(authored.year),
    palette,
    grid: frame.grid,
    tribes: DEFAULT_TRIBE_CUT,
  })
  return gzipSync(encodeReadyYear({ stamp, settled, tribes }))
}
