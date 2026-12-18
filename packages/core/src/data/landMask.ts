import { fetchWithin } from '../utils/fetchWithin'
import { readBytes } from '../utils/readBytes'

import {
  assetError,
  expectBounds,
  expectInteger,
  expectString,
  field,
  httpError,
  parseAsset,
  parseFileBytes,
} from './assetError'

import type { Heightmap } from './heightmap'
import type { GeoBounds } from '../geo/mercator'
import type { ByteReport } from '../utils/readBytes'

/**
 * Metadata sidecar for a land/water mask (matches the `.json` emitted by `files/spikes/fetch-land`).
 */
export interface LandMaskMeta {
  /** Grid width in cells. */
  width: number
  /** Grid height in cells. */
  height: number
  /** How many mask cells per DEM cell, per axis. */
  scale: number
  /** Geographic extent the grid covers — the DEM's, so the two share a coordinate space. */
  bbox: GeoBounds
  /**
   * What the mask was rasterised from, and under what terms — `"Natural Earth 10m land minus lakes
   * (public domain)"` for the shipped one.
   *
   * **Carried with the data, never restated by a reader**: the Cartographer records it as the provenance
   * of every anchor it inserts along the coast traced from this mask, and a copy of the sentence in a
   * second place would drift from the file the day the mask is regenerated from another source.
   */
  source: string
}

/**
 * Which parts of the map are land.
 *
 * This exists as its own port because a heightmap cannot answer the question. Elevation says "how
 * high", not "wet or dry": roughly a quarter of the Netherlands lies below sea level and stays dry
 * only through dikes and pumps, so a 0 m threshold drowns Amsterdam and Rotterdam, while a closed
 * basin like the Caspian sits below zero and genuinely is water. The two facts cannot be told apart
 * from elevation alone, at any resolution.
 */
export interface LandMask {
  /** The grid this mask is sampled on. */
  meta: LandMaskMeta
  /**
   * Whether the nearest cell to a normalized coordinate is land.
   * @param u - horizontal coordinate `[0, 1]` (0 = west edge)
   * @param v - vertical coordinate `[0, 1]` (0 = north edge)
   * @returns `true` over land
   */
  isLand(u: number, v: number): boolean
  /**
   * The land fraction around a normalized coordinate, bilinearly interpolated across the four
   * surrounding cells. A continuous `[0, 1]` value is what lets the shore be drawn with a soft,
   * sub-cell edge rather than a staircase of whole cells.
   * @param u - horizontal coordinate `[0, 1]` (0 = west edge)
   * @param v - vertical coordinate `[0, 1]` (0 = north edge)
   * @returns the land fraction in `[0, 1]` (0 = all water, 1 = all land)
   */
  coverage(u: number, v: number): number
  /**
   * The mask as a packed bitfield (MSB first, row-major, 1 = land) — the only form of itself a mask can
   * cross a worker boundary in, since neither a closure nor a predicate survives a `postMessage`.
   *
   * A packed mask hands back its own storage rather than copying it, so **transferring the result
   * detaches the mask you took it from**. Copy it first if the buffer is going to be transferred.
   * @returns the packed bits, `ceil(width * height / 8)` bytes
   */
  pack(): Uint8Array
}

/**
 * A pluggable source of {@link LandMask} data (fetch, mock, derived from elevation…).
 */
export interface LandMaskSource {
  /**
   * Load the mask.
   * @param onBytes - where the mask's download tells its bytes received, when a bar counts them (ATLAS-333)
   * @returns the loaded mask
   */
  load(onBytes?: ByteReport): Promise<LandMask>
}

/**
 * Wrap a per-cell land predicate into a {@link LandMask}, adding nearest and bilinear sampling.
 * @param meta - the grid metadata
 * @param at - whether a given cell is land; called with in-range coordinates only
 * @returns the mask
 */
export function createLandMask(
  meta: LandMaskMeta,
  at: (col: number, row: number) => boolean
): LandMask {
  const { width, height } = meta
  const clampedAt = (col: number, row: number): number => {
    const cx = col < 0 ? 0 : col >= width ? width - 1 : col
    const cy = row < 0 ? 0 : row >= height ? height - 1 : row
    return at(cx, cy) ? 1 : 0
  }
  return {
    meta,
    isLand(u: number, v: number): boolean {
      const col = Math.round(Math.min(width - 1, Math.max(0, u * (width - 1))))
      const row = Math.round(Math.min(height - 1, Math.max(0, v * (height - 1))))
      return clampedAt(col, row) === 1
    },
    coverage(u: number, v: number): number {
      const fx = Math.min(width - 1, Math.max(0, u * (width - 1)))
      const fy = Math.min(height - 1, Math.max(0, v * (height - 1)))
      const x0 = Math.floor(fx)
      const y0 = Math.floor(fy)
      const tx = fx - x0
      const ty = fy - y0
      const top = clampedAt(x0, y0) * (1 - tx) + clampedAt(x0 + 1, y0) * tx
      const bottom = clampedAt(x0, y0 + 1) * (1 - tx) + clampedAt(x0 + 1, y0 + 1) * tx
      return top * (1 - ty) + bottom * ty
    },
    pack(): Uint8Array {
      const bits = new Uint8Array(Math.ceil((width * height) / 8))
      for (let row = 0; row < height; row++) {
        for (let col = 0; col < width; col++) {
          if (!at(col, row)) continue
          const index = row * width + col
          bits[index >> 3] = (bits[index >> 3] ?? 0) | (1 << (7 - (index & 7)))
        }
      }
      return bits
    },
  }
}

/**
 * Wrap a packed bitfield (MSB first, row-major, 1 = land) into a {@link LandMask}.
 * @param meta - the grid metadata
 * @param bits - the packed bits, `ceil(width * height / 8)` bytes
 * @returns the mask
 */
export function createPackedLandMask(meta: LandMaskMeta, bits: Uint8Array): LandMask {
  const { width } = meta
  return {
    ...createLandMask(meta, (col, row) => {
      const index = row * width + col
      return ((bits[index >> 3] ?? 0) >> (7 - (index & 7))) % 2 === 1
    }),
    // Already packed — hand back the storage rather than walking 23 million cells to rebuild it.
    pack: () => bits,
  }
}

/**
 * Derive a mask from a heightmap by thresholding elevation — the pre-mask behaviour, kept as a fallback
 * when the asset is unavailable and as a dependency-free stand-in for tests.
 *
 * Known to be wrong wherever dry land sits below the threshold (the Dutch polders) or water sits above
 * it (any lake). That is the whole reason the real mask exists; this is a degraded mode, not an
 * equivalent.
 * @param heightmap - the elevation source
 * @param seaLevel - elevation (metres) at/below which a sample counts as water
 * @returns the derived mask
 */
export function createElevationLandMask(heightmap: Heightmap, seaLevel: number): LandMask {
  const { width, height, bbox } = heightmap.meta
  const data = heightmap.data
  const source = 'derived from elevation above sea level'
  return createLandMask({ width, height, scale: 1, bbox, source }, (col, row) => {
    return (data[row * width + col] ?? 0) > seaLevel
  })
}

/**
 * Create a {@link LandMaskSource} that fetches `<basePath>.json` + `<basePath>.bin`.
 * @param basePath - path without extension, e.g. `/masks/europe-land`
 * @param init - the options of each read — the atlas asks its physical files to be checked anew (`cache: 'no-cache'`,
 *   Copilot's review of PR #5: a copy cached under an older frame must not be served fresh); none, the browser's own
 * @returns a fetch-backed mask source
 */
export function createFetchLandMaskSource(basePath: string, init?: RequestInit): LandMaskSource {
  return {
    async load(onBytes?: ByteReport): Promise<LandMask> {
      const metaPath = `${basePath}.json`
      const metaResponse = await fetchWithin(metaPath, init)
      if (!metaResponse.ok) throw httpError('landMask', metaPath, metaResponse.status)
      const json: unknown = await metaResponse.json()
      const meta = parseLandMaskMeta(json, metaPath)
      // The size is read only when the download is counted (review ARCH-001).
      const counted =
        onBytes === undefined
          ? undefined
          : { total: parseFileBytes('landMask', json, metaPath), report: onBytes }

      const binPath = `${basePath}.bin`
      const binResponse = await fetchWithin(binPath, init)
      if (!binResponse.ok) throw httpError('landMask', binPath, binResponse.status)
      const bits = new Uint8Array(await readBytes(binResponse, counted))

      const expected = Math.ceil((meta.width * meta.height) / 8)
      if (bits.byteLength < expected)
        throw assetError(
          'landMask',
          'consistency',
          binPath,
          `${String(bits.byteLength)} bytes for a ${String(meta.width)}×${String(meta.height)} grid, expected ${String(expected)}`
        )
      return createPackedLandMask(meta, bits)
    },
  }
}

/**
 * Read a fetched value as {@link LandMaskMeta}, or fail naming the field that is wrong.
 * @param value - the parsed JSON, of no known shape
 * @param source - where it came from, for the message
 * @returns the metadata
 */
export function parseLandMaskMeta(value: unknown, source: string): LandMaskMeta {
  return parseAsset('landMask', source, () => {
    const at = field(value, 'meta')
    return {
      width: expectInteger(at('width'), 'meta.width', 1),
      height: expectInteger(at('height'), 'meta.height', 1),
      scale: expectInteger(at('scale'), 'meta.scale', 1),
      bbox: expectBounds(at('bbox'), 'meta.bbox'),
      source: expectString(at('source'), 'meta.source'),
    }
  })
}
