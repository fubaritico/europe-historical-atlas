/**
 * **The coast traced once, at the build** (ATLAS-430): the land mask's shoreline — ~2 s of the page's thread at every
 * visit before — traced here and written in the coast file's format (`core/data/coastFile`), gzipped: ~0.25 MB, read by
 * the page in ~10 ms (measured 2026-12-15). The host serves a `.bin` as it is, uncompressed (checked 2026-11-10), so it
 * is gzipped here and inflated by the page, as the years' prepared files are (`readyBake.ts`).
 */

import { gzipSync } from 'node:zlib'

import { traceMaskCoast } from '@europe-historical-atlas/core/data/coastFile'

import { namedByBytes } from './bakedFile'
import { landMaskOnDisk } from './readyBake'

import type { BakedFile } from './bakedFile'

/** The folder of the built site the coast is written in, under the atlas's base. */
const COAST_FOLDER = 'coast'

/**
 * Trace the land mask's coast as the page would, gzipped and named by its bytes.
 * @param publicDir - the atlas's public folder, holding the land mask
 * @returns the file and where it is written
 * @throws when the mask cannot be read, or its coast leaves the grid's half steps (`encodeCoast`)
 */
export function bakeCoast(publicDir: string): BakedFile {
  const bytes = gzipSync(traceMaskCoast(landMaskOnDisk(publicDir)), { level: 9 })
  return namedByBytes(COAST_FOLDER, 'coast', 'bin', new Uint8Array(bytes))
}
