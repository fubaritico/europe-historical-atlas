/**
 * **Which image tiles a frame wants** (`files/plans/atlas/image-tiles.md`): the tier the zoom stands at — one tier a
 * level of detail, entered at the level's stop — is the finest; under the camera's footprint, each tile at the tier its
 * distance to the camera calls for, within a budget. The farthest tier is wanted whole: it is the net under every
 * other, so a tile not in yet shows the tier above it, never a hole. Pure: literals in, tiles out.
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
 * The tiles of a tier a rectangle covers, a tile of margin around, that hold a territory — the others have no file.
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
 * The screen pixels one pixel of a tile may span before the tile gives way to its four children of the tier below:
 * one — a tile's pixel no bigger than the screen's (CSS pixels). Finer would ask for tiles the screen cannot show.
 */
const TEXEL_PX = 1

/** Where the camera stands and how it projects, in the map's world space — what a tile's size on screen is read from. */
export interface GroundView {
  /** The camera's footprint on the ground. */
  readonly footprint: GroundRect
  /** The camera's position: `x`, `y` (its height over the ground), `z`. */
  readonly eye: readonly [x: number, y: number, z: number]
  /** The screen pixels a world unit spans one world unit away, {@link focalPx}. */
  readonly focalPx: number
}

/** A camera's view of the map, as the tiles are chosen from it. */
export interface TileView {
  /** The camera's footprint on the map, normalized. */
  readonly rect: MapRect
  /** The camera's position, world space. */
  readonly eye: readonly [x: number, y: number, z: number]
  /** The screen pixels a world unit spans one world unit away. */
  readonly focalPx: number
  /** The map plane's world width and depth — the plane's centre at the map's. */
  readonly plane: { readonly width: number; readonly depth: number }
}

/**
 * The screen pixels a world unit spans one world unit away from a camera.
 * @param heightPx - the screen's height, CSS pixels
 * @param fovDeg - the camera's vertical field as projected (`getEffectiveFOV`), degrees
 * @returns the focal length, pixels
 */
export function focalPx(heightPx: number, fovDeg: number): number {
  return heightPx / 2 / Math.tan((fovDeg * Math.PI) / 360)
}

/**
 * A camera's view of the map from its view of the ground.
 * @param ground - the footprint, the eye and the focal length
 * @param plane - the map plane's world width and depth
 * @param plane.width - its width, on X
 * @param plane.depth - its depth, on Z
 * @returns the view
 */
export function tileViewOf(ground: GroundView, plane: { width: number; depth: number }): TileView {
  return {
    rect: footprintOnMap(ground.footprint, plane),
    eye: ground.eye,
    focalPx: ground.focalPx,
    plane,
  }
}

/** A tile in the choosing: where it is, how far, and the screen pixels one of its pixels spans. */
interface Leaf {
  /** The tile. */
  readonly at: TileAt
  /** Its nearest point's distance to the camera, world units. */
  readonly distance: number
  /** The screen pixels one of its pixels spans, at its nearest point to the camera. */
  readonly texelPx: number
}

/**
 * A tier of the pyramid — only ever asked of a tier a tile was taken from.
 * @param meta - the year's tiles
 * @param tier - the tier's index
 * @returns the tier
 * @throws when the pyramid lacks it — a tile of no tier is a defect of this module
 */
function shapeOf(meta: ImageTilesMeta, tier: number): ImageTilesMeta['tiers'][number] {
  const shape = meta.tiers[tier]
  if (shape === undefined) throw new Error(`image tiles: no tier ${String(tier)} in the pyramid`)
  return shape
}

/**
 * A tile's extent on the map, normalized.
 * @param meta - the year's tiles
 * @param at - the tile
 * @returns its rectangle
 */
function tileRect(meta: ImageTilesMeta, at: TileAt): MapRect {
  const [tier, tx, ty] = at
  const cells = shapeOf(meta, tier).tileCells
  const sizeU = cells * meta.cellU
  const sizeV = cells * meta.cellV
  return { u0: tx * sizeU, u1: (tx + 1) * sizeU, v0: ty * sizeV, v1: (ty + 1) * sizeV }
}

/**
 * Whether a tile meets the camera's footprint.
 * @param meta - the year's tiles
 * @param at - the tile
 * @param rect - the footprint, normalized
 * @returns whether it is in frame
 */
function inFrame(meta: ImageTilesMeta, at: TileAt, rect: MapRect): boolean {
  const tile = tileRect(meta, at)
  return tile.u1 > rect.u0 && tile.u0 < rect.u1 && tile.v1 > rect.v0 && tile.v0 < rect.v1
}

/**
 * A tile with the screen pixels one of its pixels spans at its nearest point to the camera.
 * @param meta - the year's tiles
 * @param at - the tile
 * @param view - the camera's view
 * @returns the leaf
 */
function leafOf(meta: ImageTilesMeta, at: TileAt, view: TileView): Leaf {
  const tile = tileRect(meta, at)
  const { width, depth } = view.plane
  const [ex, ey, ez] = view.eye
  const dx = Math.max((tile.u0 - 0.5) * width - ex, 0, ex - (tile.u1 - 0.5) * width)
  const dz = Math.max((tile.v0 - 0.5) * depth - ez, 0, ez - (tile.v1 - 0.5) * depth)
  const distance = Math.hypot(dx, ey, dz)
  const texel = ((tile.u1 - tile.u0) * width) / shapeOf(meta, at[0]).tilePx
  return { at, distance, texelPx: distance > 0 ? (texel * view.focalPx) / distance : Infinity }
}

/**
 * A tile's four children in the tier below that the build painted and the camera frames.
 * @param meta - the year's tiles
 * @param at - the tile
 * @param rect - the footprint, normalized
 * @returns the children
 */
function childrenOf(meta: ImageTilesMeta, at: TileAt, rect: MapRect): TileAt[] {
  const [tier, tx, ty] = at
  const shape = meta.tiers[tier + 1]
  if (shape === undefined) return []
  const held = heldOf(shape)
  const children: TileAt[] = []
  for (const [cx, cy] of [
    [2 * tx, 2 * ty],
    [2 * tx + 1, 2 * ty],
    [2 * tx, 2 * ty + 1],
    [2 * tx + 1, 2 * ty + 1],
  ] as const) {
    const child: TileAt = [tier + 1, cx, cy]
    if (cx < shape.tilesX && cy < shape.tilesY && held.has(cy * shape.tilesX + cx))
      if (inFrame(meta, child, rect)) children.push(child)
  }
  return children
}

/**
 * The leaf to split next: first one of a tier above `floor`, whose bands are not the level the zoom shows, the one whose
 * pixels span the most screen pixels; then the one whose pixels span the most, of a tier above the one asked for and
 * past {@link TEXEL_PX} — `null` when none is.
 * @param leaves - the leaves
 * @param tier - the tier the zoom asks for, the finest
 * @param floor - the coarsest tier whose tiles hold the bands of the level the zoom shows
 * @returns the leaf and its index
 */
function coarsest(
  leaves: readonly Leaf[],
  tier: number,
  floor: number
): { leaf: Leaf; index: number } | null {
  return (
    widest(leaves, (leaf) => leaf.at[0] < floor, -1) ??
    widest(leaves, (leaf) => leaf.at[0] < tier, TEXEL_PX)
  )
}

/**
 * The leaf whose pixels span the most screen pixels among those a test lets through, past a threshold.
 * @param leaves - the leaves
 * @param admits - whether a leaf may be split
 * @param past - the span a leaf's pixels must pass
 * @returns the leaf and its index, `null` when none does
 */
function widest(
  leaves: readonly Leaf[],
  admits: (leaf: Leaf) => boolean,
  past: number
): { leaf: Leaf; index: number } | null {
  let best: { leaf: Leaf; index: number } | null = null
  for (const [index, leaf] of leaves.entries()) {
    if (admits(leaf) && leaf.texelPx > (best?.leaf.texelPx ?? past)) best = { leaf, index }
  }
  return best
}

/**
 * The tiles a frame wants, in the order they are to be fetched: the farthest tier whole — the net under every other —
 * then the tiles in frame, **each at the tier its distance to the camera calls for** (the dev, 2026-12-15: close up, the
 * tiles of the tier asked for covered a part of a tilted view only). From the farthest tier, the tile whose pixels span
 * the most screen pixels is split into its children, until each spans at most {@link TEXEL_PX}, the tier the zoom asks
 * for is reached, or a split would pass `budget` — the near side first, the horizon coarser. The nearest come first.
 *
 * **But never coarser than `floor` while the budget allows** (ATLAS-735): a tier is a level of homage too — its tiles
 * hold the bands of its level and the next (`core/pipeline/imageTiles`) — so a tile above the level the zoom shows would
 * draw its suzerains' bands only, the vassals' gone; seen in 1100, close up, the day the tiers went by distance.
 * No margin around the footprint (there was a tile of one before): the budget is spent on what the screen shows, and a
 * tile entering the frame shows the tier above it until it lands.
 * @param meta - the year's tiles
 * @param tier - the tier the zoom asks for: no tile is finer
 * @param view - the camera's view
 * @param budget - the most tiles in frame, past the farthest tier's
 * @param floor - the coarsest tier whose tiles hold the bands of the level the zoom shows: `min(tier, levels - 1)`
 * @returns the tiles
 */
export function wantedTiles(
  meta: ImageTilesMeta,
  tier: number,
  view: TileView,
  budget: number,
  floor: number
): TileAt[] {
  const net = tilesIn(meta, 0, WHOLE_MAP)
  if (tier < 1) return net
  const leaves = net
    .filter((at) => inFrame(meta, at, view.rect))
    .map((at) => leafOf(meta, at, view))
  let inFrameCount = 0
  const least = Math.min(tier, floor)
  for (
    let split = coarsest(leaves, tier, least);
    split !== null;
    split = coarsest(leaves, tier, least)
  ) {
    const parent = split.leaf
    const children = childrenOf(meta, parent.at, view.rect).map((at) => leafOf(meta, at, view))
    const after = inFrameCount - (parent.at[0] >= 1 ? 1 : 0) + children.length
    if (after > budget) break
    leaves.splice(split.index, 1, ...children)
    inFrameCount = after
  }
  const finer = leaves.filter((leaf) => leaf.at[0] >= 1).sort((a, b) => a.distance - b.distance)
  return [...net, ...finer.map((leaf) => leaf.at)]
}
