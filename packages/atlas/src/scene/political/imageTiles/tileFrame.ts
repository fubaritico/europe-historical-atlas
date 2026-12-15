/**
 * **Which image tiles a frame wants** (`files/plans/atlas/image-tiles.md`): the tier the zoom stands at — one tier a
 * level of detail, entered at the level's stop — and, of the tiers, the tiles under the camera's footprint. The
 * farthest tier is wanted whole: it is the net under every other, so a tile not in yet shows the tier above it, never a
 * hole. Pure: literals in, tiles out.
 */

import type { ImageTilesMeta } from '@europe-historical-atlas/core/pipeline/imageTiles'

/** A rectangle of the ground, in world space — a camera's footprint. */
export interface GroundRect {
  /** Its west side, on X. */
  readonly minX: number
  /** Its east side, on X. */
  readonly maxX: number
  /** Its north side, on Z — north faces −Z. */
  readonly minZ: number
  /** Its south side, on Z. */
  readonly maxZ: number
}

/** A rectangle of the map, normalized: `u` from the west, `v` from the north. */
export interface MapRect {
  /** West. */
  readonly u0: number
  /** North. */
  readonly v0: number
  /** East. */
  readonly u1: number
  /** South. */
  readonly v1: number
}

/** A tile of a year's pyramid: its tier, its column and its row. */
export type TileAt = readonly [tier: number, tx: number, ty: number]

/**
 * A tile's key within its year: `tier/tx/ty` — the one spelling, written and read here alone (review ARCH-002).
 * @param tier - its tier
 * @param tx - its column
 * @param ty - its row
 * @returns the key
 */
export function tileKey(tier: number, tx: number, ty: number): string {
  return `${String(tier)}/${String(tx)}/${String(ty)}`
}

/**
 * The tile a key names.
 * @param key - the key, {@link tileKey}
 * @returns the tile
 */
export function parseTileKey(key: string): TileAt {
  const [tier, tx, ty] = key.split('/').map(Number) as [number, number, number]
  return [tier, tx, ty]
}

/** Each tier's tiles held, as a set — made once a description, not at every frame (review ARCH-003). */
const HELD = new WeakMap<object, ReadonlySet<number>>()

/**
 * A tier's tiles held, as a set.
 * @param shape - the tier
 * @returns its held tiles
 */
function heldOf(shape: ImageTilesMeta['tiers'][number]): ReadonlySet<number> {
  let held = HELD.get(shape)
  if (held === undefined) {
    held = new Set(shape.held)
    HELD.set(shape, held)
  }
  return held
}

/** The whole map. */
export const WHOLE_MAP: MapRect = { u0: 0, v0: 0, u1: 1, v1: 1 }

/**
 * The tier a zoom reads: the last whose stop it has reached.
 * @param zoom - the camera's zoom, `[0, 1]`
 * @param stops - each tier's stop, the farthest first — the levels of detail's (`scene/detail/detailLevels`)
 * @returns the tier's index
 */
export function tierAt(zoom: number, stops: readonly number[]): number {
  let tier = 0
  stops.forEach((stop, index) => {
    if (zoom >= stop) tier = index
  })
  return tier
}

/**
 * The camera's footprint on the map, normalized.
 * @param footprint - the footprint on the ground, world units
 * @param plane - the map plane's world width and depth
 * @param plane.width - its width, on X
 * @param plane.depth - its depth, on Z
 * @returns the rectangle
 */
export function footprintOnMap(
  footprint: GroundRect,
  plane: { width: number; depth: number }
): MapRect {
  return {
    u0: footprint.minX / plane.width + 0.5,
    u1: footprint.maxX / plane.width + 0.5,
    v0: footprint.minZ / plane.depth + 0.5,
    v1: footprint.maxZ / plane.depth + 0.5,
  }
}

/**
 * The tiles of a tier a rectangle covers, a tile of margin around, that hold a polity — the others have no file.
 * @param meta - the year's tiles
 * @param tier - the tier's index
 * @param rect - the rectangle
 * @returns the tiles, row by row
 */
export function tilesIn(meta: ImageTilesMeta, tier: number, rect: MapRect): TileAt[] {
  const shape = meta.tiers[tier]
  if (shape === undefined) return []
  const held = heldOf(shape)
  const sizeU = shape.tileCells * meta.cellU
  const sizeV = shape.tileCells * meta.cellV
  const x0 = Math.max(0, Math.floor(rect.u0 / sizeU) - 1)
  const x1 = Math.min(shape.tilesX - 1, Math.floor(rect.u1 / sizeU) + 1)
  const y0 = Math.max(0, Math.floor(rect.v0 / sizeV) - 1)
  const y1 = Math.min(shape.tilesY - 1, Math.floor(rect.v1 / sizeV) + 1)
  const tiles: TileAt[] = []
  for (let ty = y0; ty <= y1; ty++)
    for (let tx = x0; tx <= x1; tx++)
      if (held.has(ty * shape.tilesX + tx)) tiles.push([tier, tx, ty])
  return tiles
}

/**
 * The tiles a frame wants, in the order they are to be fetched: the farthest tier whole, then the tier asked for in
 * frame, then the tier just above it in frame — what shows while the one asked for comes in. The tiers between are not
 * wanted: the farthest stands under them.
 * @param meta - the year's tiles
 * @param tier - the tier the zoom asks for
 * @param rect - the camera's footprint, normalized
 * @returns the tiles
 */
export function wantedTiles(meta: ImageTilesMeta, tier: number, rect: MapRect): TileAt[] {
  const wanted = tilesIn(meta, 0, WHOLE_MAP)
  if (tier >= 1) wanted.push(...tilesIn(meta, tier, rect))
  if (tier >= 2) wanted.push(...tilesIn(meta, tier - 1, rect))
  return wanted
}
