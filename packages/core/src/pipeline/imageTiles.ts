/**
 * **A year painted into tiles of pictures** (`files/plans/atlas/image-tiles.md`, the dev, 2026-12-14: _« faut aller
 * jusqu'au bout de ce procédé »_): the map as an online map is — drawn once, at the build, in pictures the page only
 * lays. One pyramid of tiers, one tier a zoom stop (`files/plans/atlas/tiles.md` § 0): the same pixel size, the tiles
 * four times larger on the ground a tier up.
 *
 * **A pixel says what it belongs to, never its colour**, so one picture serves every palette and every level of homage:
 *
 * | bits of red, green, blue | hold |
 * | --- | --- |
 * | the 12 high | the territory's index in the year plus one, `0` for no one — the deepest territory, whose tint at each level the page looks up |
 * | the next 6 | the distance to the edge of the block it belongs to at the tier's level, `0` on the edge, {@link IMAGE_DISTANCE_STEPS} at {@link IMAGE_BAND_KM} |
 * | the 6 low | the same at the next level, one deeper, so the band changes as the tints are mixed between the two |
 *
 * **The alpha carries nothing, always `255`** (the dev, 2026-12-14; format version 2): a browser that decodes the
 * picture itself multiplies the colour by the alpha — Safari, measured — so a value there would be lost.
 *
 * **A block** is the territories wearing one displayed suzerain's colour at the level ({@link groupLevelsOf}): a suzerain and
 * the vassals folded into it are one block, as the fills' bands read them (`vassalBands`, ATLAS-603); two neighbours of
 * one colour that are not one suzerain's are two (ATLAS-735). No one beyond the edge — the sea, unclaimed land — is an
 * edge too: the fills band the coast.
 */

import { rasteriseRegions } from '../data/regionRaster'
import { SOVEREIGN_BAND_WIDTH_KM, VASSAL_BAND_WIDTH_KM } from '../data/vassalBand'
import { distanceToOutside } from '../geo/distanceTransform'

import type { HomageLevels } from '../data/homageLevels'
import type { Region } from '../data/regionSource'
import type { RgbColor } from '../utils/color'

/** A tier of the pyramid: the side of its tiles, in relief cells, and in pixels. */
export interface ImageTier {
  /** Relief cells along a tile's side. */
  readonly tileCells: number
  /** Pixels along a tile's side. */
  readonly tilePx: number
}

/**
 * The pyramid, the farthest tier first, one a zoom stop (`scene/detail/detailLevels`: 0, 0.45, 0.65, 0.8): a pixel of
 * ~3.8, 1.9, 0.95 and 0.48 km at 45° N, against a screen pixel of ~2.3, 1.5, 1.1 and 0.4 km at those stops. A first
 * proposal, to measure.
 */
export const IMAGE_TIERS: readonly ImageTier[] = [
  { tileCells: 256, tilePx: 512 },
  { tileCells: 128, tilePx: 512 },
  { tileCells: 64, tilePx: 512 },
  { tileCells: 32, tilePx: 512 },
]

/**
 * The widest band, km: the distances are clamped to it, so both bands must lie within — the sovereigns' (20 km) and the
 * vassals' (12). Clamped at 12 (format 2), every pixel deeper than 12 km in a sovereign read as standing in its band, and
 * its whole ground was darkened where its vassals' was not (seen by the dev, 2026-12-14).
 */
export const IMAGE_BAND_KM = Math.max(SOVEREIGN_BAND_WIDTH_KM, VASSAL_BAND_WIDTH_KM)

/**
 * The steps a distance is told in, `0` on the edge to {@link IMAGE_DISTANCE_STEPS} at {@link IMAGE_BAND_KM}: six bits,
 * ~320 m a step — finer than the closest tier's pixel (~470 m), and the band is smoothed between pixels.
 */
export const IMAGE_DISTANCE_STEPS = 63

/**
 * How many territories a year's tiles can tell apart: twelve bits, `0` for no one (the dev, 2026-12-14 — 1400 has fewer
 * than a thousand).
 */
export const IMAGE_MAX_TERRITORIES = 4095

/** A tile's place in its tier. */
export interface ImageTileAt {
  /** The tier's index in {@link IMAGE_TIERS}. */
  readonly tier: number
  /** The tile's column, from the west. */
  readonly tx: number
  /** The tile's row, from the north. */
  readonly ty: number
}

/** A year, as the tiles are painted from it. */
export interface ImageTileYear {
  /** The territories, in the year's order, in normalized map coordinates. */
  readonly regions: readonly Region[]
  /** Each display level's tint of each territory, level 0 first — the settled year's. */
  readonly tintLevels: readonly (readonly (RgbColor | null)[])[]
  /**
   * Each display level's group of each territory, level 0 first ({@link groupLevelsOf}): the territories of one group are
   * measured against their outline together, the limits between them cancelled — the bands' blocks.
   */
  readonly groupLevels: readonly (readonly number[])[]
  /** The relief's cells across and down. */
  readonly grid: { readonly segX: number; readonly segY: number }
  /**
   * A relief cell's side on the ground at a map row, km — the map is a Mercator one: the same width shrinks to the north.
   * @param v - the row, normalized, `0` at the north
   * @returns km per relief cell there
   */
  readonly kmPerCell: (v: number) => number
}

/**
 * How many tiles a tier holds across and down.
 * @param tier - the tier
 * @param grid - the relief's cells
 * @param grid.segX - across
 * @param grid.segY - down
 * @returns its columns and rows
 */
export function tierSize(
  tier: ImageTier,
  grid: { readonly segX: number; readonly segY: number }
): { tilesX: number; tilesY: number } {
  return {
    tilesX: Math.ceil(grid.segX / tier.tileCells),
    tilesY: Math.ceil(grid.segY / tier.tileCells),
  }
}

/**
 * The display level a tier shows, and the one below it, within the year's levels.
 * @param tier - the tier's index
 * @param levels - how many levels the year has
 * @returns the two levels
 */
export function tierLevels(tier: number, levels: number): { level: number; next: number } {
  const top = Math.max(0, levels - 1)
  return { level: Math.min(tier, top), next: Math.min(tier + 1, top) }
}

/**
 * **Each display level's group of each territory: the territory whose colour it wears there** (`HomageLevels.blockAt`) —
 * the rule of the bands before the tiles (`vassalBands`, ATLAS-603: *"il faut afficher les bandes partout"*). A suzerain
 * and its vassals folded into it are one block, their limits cancelled; **two territories of one colour that are not one
 * suzerain's stay two blocks**, each banded along its own outline (ATLAS-735: told apart by their tints, the duchies of
 * the Empire in 1100, of one colour, had lost their bands). **The tributaries of one sovereign are one block from afar**,
 * each in its own colour (`data/tributary`). A territory with no tint at a level — a tribe — or with no id
 * is a block of its own.
 * @param regions - the territories, in the year's order
 * @param tintLevels - each level's tint of each territory, the settled year's
 * @param homage - the year's homage read as levels
 * @returns each level's group of each territory, level 0 first
 */
export function groupLevelsOf(
  regions: readonly Pick<Region, 'territoryId'>[],
  tintLevels: readonly (readonly (RgbColor | null)[])[],
  homage: Pick<HomageLevels, 'blockAt'>
): number[][] {
  const ids = new Map<string, number>()
  const groupOf = (id: string): number => {
    const known = ids.get(id)
    if (known !== undefined) return known
    ids.set(id, ids.size)
    return ids.size - 1
  }
  return tintLevels.map((tints, level) =>
    regions.map(({ territoryId }, index) =>
      tints[index] === null || tints[index] === undefined || territoryId === undefined
        ? -(index + 2)
        : groupOf(homage.blockAt(territoryId, level))
    )
  )
}

/**
 * Each territory's block at a level, as the distances read it.
 * @param groups - the level's group of each territory
 * @returns the blocks, by territory
 */
function blocksOf(groups: readonly number[]): Int32Array {
  return Int32Array.from(groups)
}

/**
 * The distance of each pixel to the nearest edge of its block, in pixels — an edge pixel is one whose neighbour
 * belongs to another block or to no one.
 * @param cells - the territory of each pixel, `-1` for no one
 * @param blocks - each territory's block
 * @param width - the window's width in pixels
 * @param height - its height
 * @returns the distances; `Infinity` everywhere when the window holds no edge
 */
function edgeDistances(
  cells: Int16Array,
  blocks: Int32Array,
  width: number,
  height: number
): Float32Array {
  const block = (i: number): number => {
    const index = cells[i] ?? -1
    return index < 0 ? -1 : (blocks[index] ?? -1)
  }
  const mask = new Uint8Array(width * height).fill(1)
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = y * width + x
      const here = block(i)
      if (x + 1 < width && block(i + 1) !== here) {
        mask[i] = 0
        mask[i + 1] = 0
      }
      if (y + 1 < height && block(i + width) !== here) {
        mask[i] = 0
        mask[i + width] = 0
      }
    }
  }
  return mask.includes(0)
    ? distanceToOutside(mask, width, height)
    : new Float32Array(width * height).fill(Infinity)
}

/** A territory's box, normalized: west, north, east, south. */
type Box = readonly [number, number, number, number]

/** Each territory's box, made once a territory: every tile asks it. */
const BOXES = new WeakMap<Region, Box>()

/**
 * A territory's box.
 * @param region - the territory
 * @returns its box; an empty one for a territory with no point
 */
function boxOf(region: Region): Box {
  const known = BOXES.get(region)
  if (known) return known
  let west = Infinity
  let north = Infinity
  let east = -Infinity
  let south = -Infinity
  for (const ring of region.rings) {
    for (const { u, v } of ring) {
      if (u < west) west = u
      if (u > east) east = u
      if (v < north) north = v
      if (v > south) south = v
    }
  }
  const box: Box = [west, north, east, south]
  BOXES.set(region, box)
  return box
}

/**
 * The territories whose box meets a window, moved into the window's own coordinates; the others keep their index with no
 * ring, so a pixel's territory is its index in the year.
 * @param regions - the year's territories
 * @param window - the window, normalized: west, north, east, south
 * @param window.u0 - west
 * @param window.v0 - north
 * @param window.u1 - east
 * @param window.v1 - south
 * @returns the territories, each at its index
 */
function regionsIn(
  regions: readonly Region[],
  window: { u0: number; v0: number; u1: number; v1: number }
): Region[] {
  const { u0, v0, u1, v1 } = window
  return regions.map((region) => {
    const [west, north, east, south] = boxOf(region)
    if (east < u0 || west > u1 || south < v0 || north > v1) return { ...region, rings: [] }
    return {
      ...region,
      rings: region.rings.map((ring) =>
        ring.map(({ u, v }) => ({ u: (u - u0) / (u1 - u0), v: (v - v0) / (v1 - v0) }))
      ),
    }
  })
}

/** A tile's window: the tile and a margin around it, in pixels and in normalized map coordinates. */
interface TileWindow {
  /** The tile's side in pixels. */
  readonly tilePx: number
  /** The margin's width in pixels. */
  readonly margin: number
  /** The window's side in pixels: the tile and its margin on both sides. */
  readonly side: number
  /** A pixel's side on the ground, km. */
  readonly kmPerPx: number
  /** The window's first and last pixel centres, normalized: west, north, east, south. */
  readonly bounds: {
    readonly u0: number
    readonly v0: number
    readonly u1: number
    readonly v1: number
  }
}

/**
 * A tile's window, with a margin as wide as the band, so the distance of a pixel near the tile's side sees the edges
 * beyond it.
 * @param year - the year
 * @param at - the tile
 * @param tier - its tier
 * @returns the window
 */
function tileWindow(year: ImageTileYear, at: ImageTileAt, tier: ImageTier): TileWindow {
  const { segX, segY } = year.grid
  const { tilePx, tileCells } = tier
  const pxPerCell = tilePx / tileCells
  // The tile's middle row, for the pixel's size on the ground.
  const kmPerPx = year.kmPerCell(((at.ty + 0.5) * tileCells) / segY) / pxPerCell
  const margin = Math.ceil(IMAGE_BAND_KM / kmPerPx) + 1
  const pxU = 1 / segX / pxPerCell
  const pxV = 1 / segY / pxPerCell
  const westU = (at.tx * tileCells) / segX
  const northV = (at.ty * tileCells) / segY
  // A raster's columns run from its first pixel centre to its last, both included.
  return {
    tilePx,
    margin,
    side: tilePx + 2 * margin,
    kmPerPx,
    bounds: {
      u0: westU - (margin - 0.5) * pxU,
      v0: northV - (margin - 0.5) * pxV,
      u1: westU + (tilePx + margin - 0.5) * pxU,
      v1: northV + (tilePx + margin - 0.5) * pxV,
    },
  }
}

/**
 * The tile's pixels out of its window: the territory, the two distances as bytes.
 * @param window - the window
 * @param cells - each window pixel's territory, `-1` for no one
 * @param here - each window pixel's distance at the tier's level, in pixels
 * @param below - the same at the next level, one deeper
 * @returns the pixels, each packed in its three colours as the module's table says, its alpha full; `null` when no pixel
 *   of the tile has a territory
 */
function tilePixels(
  window: TileWindow,
  cells: Int16Array,
  here: Float32Array,
  below: Float32Array
): Uint8Array | null {
  const { tilePx, margin, side, kmPerPx } = window
  const pixels = new Uint8Array(tilePx * tilePx * 4)
  let any = false
  for (let y = 0; y < tilePx; y++) {
    for (let x = 0; x < tilePx; x++) {
      const i = (y + margin) * side + x + margin
      const index = (cells[i] ?? -1) + 1
      any ||= index > 0
      const packed =
        (index << 12) |
        (distanceStep((here[i] ?? 0) * kmPerPx) << 6) |
        distanceStep((below[i] ?? 0) * kmPerPx)
      const o = (y * tilePx + x) * 4
      pixels[o] = packed >> 16
      pixels[o + 1] = (packed >> 8) & 255
      pixels[o + 2] = packed & 255
      pixels[o + 3] = 255
    }
  }
  return any ? pixels : null
}

/**
 * Paint one tile of a tier.
 * @param year - the year
 * @param at - the tile
 * @returns its pixels, RGBA row by row from the north, packed as `tilePixels` says; `null` when no territory is in it
 * @throws when the tier is not one of {@link IMAGE_TIERS}, or the year has more territories than the tiles tell apart
 */
export function paintImageTile(year: ImageTileYear, at: ImageTileAt): Uint8Array | null {
  const tier = IMAGE_TIERS[at.tier]
  if (tier === undefined) throw new Error(`[atlas] no image tier ${String(at.tier)}`)
  if (year.regions.length > IMAGE_MAX_TERRITORIES)
    throw new Error(
      `[atlas] ${String(year.regions.length)} territories, the image tiles tell ${String(IMAGE_MAX_TERRITORIES)} apart`
    )
  const window = tileWindow(year, at, tier)
  const local = regionsIn(year.regions, window.bounds)
  if (local.every((region) => region.rings.length === 0)) return null
  const { side } = window
  const { cells } = rasteriseRegions(local, side, side)
  const { level, next } = tierLevels(at.tier, year.tintLevels.length)
  const here = edgeDistances(cells, blocksOf(year.groupLevels[level] ?? []), side, side)
  const below =
    next === level ? here : edgeDistances(cells, blocksOf(year.groupLevels[next] ?? []), side, side)
  return tilePixels(window, cells, here, below)
}

/**
 * A distance as its step: `0` on the edge, {@link IMAGE_DISTANCE_STEPS} at {@link IMAGE_BAND_KM} and beyond.
 * @param km - the distance
 * @returns the step
 */
export function distanceStep(km: number): number {
  return Math.min(
    IMAGE_DISTANCE_STEPS,
    Math.round((Math.max(0, km) / IMAGE_BAND_KM) * IMAGE_DISTANCE_STEPS)
  )
}

/**
 * A pixel of a tile read back: its territory's index plus one, and its two distances' steps — the shader's reading, for
 * the tests and the tools.
 * @param pixels - the tile's pixels
 * @param at - the pixel's index
 * @returns the index plus one, the step at the tier's level, the step at the next level, one deeper
 */
export function readTilePixel(pixels: Uint8Array, at: number): [number, number, number] {
  const o = at * 4
  const packed = ((pixels[o] ?? 0) << 16) | ((pixels[o + 1] ?? 0) << 8) | (pixels[o + 2] ?? 0)
  return [packed >> 12, (packed >> 6) & 63, packed & 63]
}

/** The version of a year's tiles' description: a page refuses another. */
export const IMAGE_TILES_VERSION = 3

/** The description of a year's tiles, in its folder. */
export const IMAGE_TILES_FILE = 'tiles.json'

/** The folder of a year's tiles, beside its description. */
export const IMAGE_TILES_FOLDER = 'tiles'

/** One tier, as the description holds it. */
export interface ImageTilesTier extends ImageTier {
  /** Tiles across. */
  readonly tilesX: number
  /** Tiles down. */
  readonly tilesY: number
  /** The tiles that hold a territory, by their index row by row (`ty × tilesX + tx`); the others have no file. */
  readonly held: readonly number[]
}

/** A year's tiles, as the build describes them beside them. */
export interface ImageTilesMeta {
  /** {@link IMAGE_TILES_VERSION}. */
  readonly version: number
  /** The key of the year's files the tiles were painted from (`overlapsKey`): another key, and they are not this map's. */
  readonly key: string
  /** A relief cell's side in the map's `u`. */
  readonly cellU: number
  /** A relief cell's side in the map's `v`. */
  readonly cellV: number
  /** The distance the last step stands for, km ({@link IMAGE_DISTANCE_STEPS}). */
  readonly bandKm: number
  /** The tiers, the farthest first. */
  readonly tiers: readonly ImageTilesTier[]
}

/**
 * Where a year's tiles' description is.
 * @param yearsBase - the folder holding the year folders
 * @param year - the year
 * @returns its path
 */
export function imageTilesPath(yearsBase: string, year: number): string {
  return `${yearsBase}/${String(year)}/${IMAGE_TILES_FILE}`
}

/**
 * Where one tile is.
 * @param yearsBase - the folder holding the year folders
 * @param year - the year
 * @param at - the tile
 * @returns its path
 */
export function imageTilePath(yearsBase: string, year: number, at: ImageTileAt): string {
  return `${yearsBase}/${String(year)}/${IMAGE_TILES_FOLDER}/${String(at.tier)}/${String(at.tx)}-${String(at.ty)}.png`
}

/**
 * Whether a value is a whole number at least `min`.
 * @param value - the value
 * @param min - the least it may be
 * @returns `true` when it is
 */
function wholeFrom(value: unknown, min: number): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= min
}

/**
 * One tier of a description, checked.
 * @param value - what was read
 * @param where - named in a refusal
 * @returns the tier
 * @throws when it is not a tier
 */
function readTier(value: unknown, where: string): ImageTilesTier {
  const tier = (value ?? {}) as Record<string, unknown>
  const { tileCells, tilePx, tilesX, tilesY, held } = tier
  if (
    !wholeFrom(tileCells, 1) ||
    !wholeFrom(tilePx, 1) ||
    !wholeFrom(tilesX, 1) ||
    !wholeFrom(tilesY, 1)
  )
    throw new Error(`${where}: a tier without its sizes`)
  if (
    !Array.isArray(held) ||
    held.some((index) => !wholeFrom(index, 0) || index >= tilesX * tilesY)
  )
    throw new Error(`${where}: a tier whose tiles are not within it`)
  return { tileCells, tilePx, tilesX, tilesY, held: held as number[] }
}

/**
 * Read a year's tiles' description.
 * @param value - the parsed file
 * @param where - named in a refusal
 * @returns the description
 * @throws when it is not one, or of another version
 */
export function readImageTilesMeta(value: unknown, where: string): ImageTilesMeta {
  const meta = (value ?? {}) as Record<string, unknown>
  if (meta.version !== IMAGE_TILES_VERSION)
    throw new Error(
      `${where}: version ${String(meta.version)}, the page reads ${String(IMAGE_TILES_VERSION)}`
    )
  const { key, cellU, cellV, bandKm, tiers } = meta
  if (typeof key !== 'string') throw new Error(`${where}: no key`)
  if (typeof cellU !== 'number' || typeof cellV !== 'number' || typeof bandKm !== 'number')
    throw new Error(`${where}: no cell or band`)
  if (!Array.isArray(tiers) || tiers.length !== IMAGE_TIERS.length)
    throw new Error(
      `${where}: ${String(Array.isArray(tiers) ? tiers.length : 0)} tiers, not ${String(IMAGE_TIERS.length)}`
    )
  return {
    version: IMAGE_TILES_VERSION,
    key,
    cellU,
    cellV,
    bandKm,
    tiers: tiers.map((tier) => readTier(tier, where)),
  }
}

/** A tile painted, ready to write: where, and its pixels. */
export interface PaintedTile {
  /** The tile. */
  readonly at: ImageTileAt
  /** Its RGBA pixels. */
  readonly pixels: Uint8Array
}

/**
 * Paint every tile of every tier of a year, handing each to `take` as it is painted — a year's pixels are never all
 * held at once.
 * @param year - the year
 * @param key - the key of its files (`overlapsKey`)
 * @param take - what is done with each tile painted
 * @returns the description of the tiles
 */
export function paintImageTiles(
  year: ImageTileYear,
  key: string,
  take: (tile: PaintedTile) => void
): ImageTilesMeta {
  const tiers = IMAGE_TIERS.map((tier, index): ImageTilesTier => {
    const { tilesX, tilesY } = tierSize(tier, year.grid)
    const held: number[] = []
    for (let ty = 0; ty < tilesY; ty++) {
      for (let tx = 0; tx < tilesX; tx++) {
        const at = { tier: index, tx, ty }
        const pixels = paintImageTile(year, at)
        if (pixels === null) continue
        held.push(ty * tilesX + tx)
        take({ at, pixels })
      }
    }
    return { ...tier, tilesX, tilesY, held }
  })
  return {
    version: IMAGE_TILES_VERSION,
    key,
    cellU: 1 / year.grid.segX,
    cellV: 1 / year.grid.segY,
    bandKm: IMAGE_BAND_KM,
    tiers,
  }
}
