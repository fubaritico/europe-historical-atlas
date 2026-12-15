/**
 * **The bare terrain, baked once at the build** (ATLAS-635's performance chantier, 2026-12-15): the parchment, the
 * hypsometric tint, the hillshade and the paper's grain the worker composes at every visit — 4.2 s under Node on the
 * relief of 1920 × 1745 at supersample 2 (13.4 Mpx), the longest step of the startup — composed here under the page's
 * defaults, and written as a WebP of about 0.7 MB (quality 90: 46 dB against the raw pixels, measured the same day).
 *
 * **Under the page's defaults and with the land mask**: a page whose panel moved a texture setting, or whose mask
 * failed to arrive, bakes its own as before (`loading/stages/bareTerrain.ts`).
 *
 * **Its rows are written south first**: the page wraps the decoded picture as an `ImageBitmap`, which three uploads as
 * it is, ignoring `flipY` (`WebGLTextures.js`, read in opensrc) — the raw bake is laid north first under `flipY`
 * (`scene/relief/terrainTexture.ts`), so the flip is done here once, not by an option of `createImageBitmap` some
 * browsers may not read.
 */

import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

import sharp from 'sharp'

import { createHeightmap, parseHeightmapMeta } from '@europe-historical-atlas/core/data/heightmap'
import { bakeTerrainPixels } from '@europe-historical-atlas/core/pipeline/inlineCompute'
import { DEFAULT_TERRAIN_OPTIONS } from '@europe-historical-atlas/core/pipeline/terrainCompose'

import { landMaskOnDisk } from './readyBake'
import { readJson } from './yearOnDisk'

import type { Heightmap } from '@europe-historical-atlas/core/data/heightmap'
import type { Plugin } from 'vite'

/** The relief's path under the public folder, without its extension — the page's `ASSET_URLS.heightmap`. */
const HEIGHTMAP = 'heightmaps/europe-dem-z6-1920'

/** The WebP's quality: 46 dB against the raw pixels, a mean gap under one level of 255 (measured 2026-12-15). */
export const BARE_TERRAIN_QUALITY = 90

/** The folder of the built site the picture is written in, under the atlas's base. */
const BARE_TERRAIN_FOLDER = 'terrain'

/** The bare terrain baked: where it is written under the build's root, and its bytes. */
export interface BareTerrainImage {
  /** Its path under the build's root, named by its bytes — `terrain/bare-<hash>.webp`. */
  readonly fileName: string
  /** The WebP's bytes. */
  readonly bytes: Uint8Array
}

/**
 * The relief, read from the public folder as the page fetches it.
 * @param publicDir - the atlas's public folder
 * @returns the elevation grid
 * @throws when its files are missing, are not a relief, or do not hold as many samples as its sidecar says
 */
export function heightmapOnDisk(publicDir: string): Heightmap {
  const base = resolve(publicDir, HEIGHTMAP)
  const meta = parseHeightmapMeta(readJson(`${base}.json`), `${base}.json`)
  const raw = readFileSync(`${base}.bin`)
  // Two bytes a sample: the size checked before the view, which an odd length or offset would refuse unsaid.
  if (raw.byteLength !== meta.width * meta.height * 2) {
    throw new Error(
      `[atlas] ${base}.bin holds ${String(raw.byteLength)} bytes for a grid of ${String(meta.width)} × ${String(meta.height)} samples of two`
    )
  }
  // Copied into a buffer of its own, so the view starts aligned whatever the read's offset.
  return createHeightmap(meta, new Int16Array(new Uint8Array(raw).buffer))
}

/**
 * Turn an RGBA picture upside down, its rows in reverse order.
 * @param rgba - the picture, four bytes a pixel, its rows one after the other
 * @param width - its width in pixels
 * @param height - its height in pixels
 * @returns a new buffer, the last row first
 */
export function flipRows(rgba: Uint8Array, width: number, height: number): Uint8Array {
  const row = width * 4
  const out = new Uint8Array(rgba.length)
  for (let y = 0; y < height; y++)
    out.set(rgba.subarray(y * row, (y + 1) * row), (height - 1 - y) * row)
  return out
}

/**
 * Bake the bare terrain the page would compose at its startup, south first, as a WebP named by its bytes.
 * @param publicDir - the atlas's public folder, holding the relief and the land mask
 * @returns the picture and where it is written
 * @throws when the relief or the mask cannot be read, or the picture cannot be encoded
 */
export async function bakeBareTerrain(publicDir: string): Promise<BareTerrainImage> {
  // The worker's own bake (`bakeTerrainPixels`), under the defaults, no political tint — its first, before any year is
  // held. The mask is required: `landMaskOnDisk` throws rather than let the bake fall back on the elevation.
  const { rgba, width, height } = bakeTerrainPixels(
    heightmapOnDisk(publicDir),
    landMaskOnDisk(publicDir),
    DEFAULT_TERRAIN_OPTIONS,
    null
  )
  const bytes = await sharp(flipRows(rgba, width, height), { raw: { width, height, channels: 4 } })
    .removeAlpha() // the bake is opaque; Safari would not keep an alpha anyway (known-issues/atlas.md)
    .webp({ quality: BARE_TERRAIN_QUALITY })
    .toBuffer()
  const hash = createHash('sha256').update(bytes).digest('hex').slice(0, 12)
  return { fileName: `${BARE_TERRAIN_FOLDER}/bare-${hash}.webp`, bytes: new Uint8Array(bytes) }
}

/**
 * The build's half: the baked picture written into the bundle, under its own name.
 * @param image - the picture baked by the config, `null` on the dev server
 * @returns the plugin
 */
export function bareTerrainBake(image: BareTerrainImage | null): Plugin {
  return {
    name: 'atlas-bare-terrain',
    apply: 'build',
    generateBundle() {
      if (image === null) return
      this.emitFile({ type: 'asset', fileName: image.fileName, source: image.bytes })
    },
  }
}
