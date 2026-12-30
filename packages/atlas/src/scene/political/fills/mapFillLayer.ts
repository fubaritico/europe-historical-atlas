/**
 * How an authored year's territories are laid on the relief — by the image tiles the build painted
 * (`files/plans/atlas/image-tiles.md`, `imageTiles/imageTileLayer`) — and when they are; the tribes and the hatches,
 * laid over them, with them.
 */

import { DETAIL_LEVELS } from '../../detail/detailLevels'
import { landTexturesOf } from '../../landMask'
import { disposeHandle } from '../../layers/disposeHandle'
import { meshVertexGrid, meshWorldDepth } from '../../relief/reliefMesh'
import { WORLD_WIDTH } from '../../world'
import { rebuildHatches } from '../hatches/mapHatchLayer'
import { createImageTileLayer } from '../imageTiles/imageTileLayer'
import { parseTileKey, tileViewOf } from '../imageTiles/tileFrame'
import { paintsExactFills } from '../paintsExactFills'
import { rebuildTribes } from '../tribes/mapTribeLayer'

import type { LayerContext } from '../../layers/layerContext'
import type { ImageTileLayer } from '../imageTiles/imageTileLayer'
import type { TileView } from '../imageTiles/tileFrame'

/** Each tier's zoom stop: one tier a level of detail, entered where the level is (core's `pipeline/imageTiles`, `IMAGE_TIERS`). */
export const TIER_STOPS = DETAIL_LEVELS.map((level) => level.from)

/** Everything of the year its fills are laid from, once it has all come in. */
interface YearToTile {
  /** The relief mesh, whose geometry the tiles are drawn on. */
  readonly relief: NonNullable<LayerContext['handles']['relief']>
  /** The baked terrain the tints blend over. */
  readonly texture: NonNullable<LayerContext['handles']['texture']>
  /** The year's territories. */
  readonly regionSet: NonNullable<LayerContext['sources']['regionSet']>
  /** Its tints by level. */
  readonly tintLevels: NonNullable<LayerContext['sources']['tintLevels']>
  /** Its depths of homage. */
  readonly bandDepths: NonNullable<LayerContext['sources']['bandDepths']>
  /** The elevation, for the plane's depth and the grid. */
  readonly heightmap: NonNullable<LayerContext['sources']['heightmap']>
  /** Its image tiles' description. */
  readonly imageTiles: NonNullable<LayerContext['sources']['imageTiles']>
}

/**
 * Everything of the year its fills are laid from — or the name of what has not come in yet, for the warning.
 * @param context - the layers and what they read
 * @returns the year, or what is missing
 */
function yearToTile(context: LayerContext): YearToTile | string {
  const { relief, texture } = context.handles
  const { regionSet, tintLevels, bandDepths, heightmap, imageTiles } = context.sources
  if (!relief) return 'the relief'
  if (!texture) return 'the texture'
  if (!regionSet || !tintLevels || !bandDepths || !heightmap) return 'the year'
  if (!imageTiles) return 'its image tiles'
  return { relief, texture, regionSet, tintLevels, bandDepths, heightmap, imageTiles }
}

/**
 * Let go of tiles fetched with a year and never placed: a browser's decoded picture holds memory until it is closed.
 * @param seed - the tiles, if any
 */
function dropSeed(seed: LayerContext['tileSeed']): void {
  for (const image of seed?.tiles.values() ?? []) image.close()
}

/**
 * Place the farthest tiles fetched with the year, and let them go: it is never shown without its countries. Placed only
 * in the layer built from that very description.
 * @param seed - the tiles fetched with the year, if any
 * @param layer - the year's layer
 * @param meta - the description it was built from
 */
function placeSeed(
  seed: LayerContext['tileSeed'],
  layer: ImageTileLayer,
  meta: YearToTile['imageTiles']
): void {
  if (seed === null) return
  // Another map's tiles are let go, never placed.
  if (seed.meta !== meta) {
    dropSeed(seed)
    return
  }
  for (const [key, image] of seed.tiles) layer.seed(parseTileKey(key), image)
}

/**
 * Take the year's colour off the relief: its fills, its tribes and its hatches, which are built again together.
 * @param scene - the scene they are on
 * @param handles - the layers' handles, emptied of the three
 */
function clearTints(scene: LayerContext['scene'], handles: LayerContext['handles']): void {
  disposeHandle(scene, handles.fills)
  handles.fills = null
  disposeHandle(scene, handles.tribes)
  handles.tribes = null
  disposeHandle(scene, handles.hatches)
  handles.hatches = null
}

/**
 * A year's layer of image tiles over the relief, its tiles fetched through the layers' port.
 * @param context - the layers and what they read
 * @param year - everything of the year it is laid from
 * @returns the layer, holding no tile yet
 */
function tileLayerOf(context: LayerContext, year: YearToTile): ImageTileLayer {
  const { dev } = context
  const tiles = context.imageTiles
  const at = year.regionSet.year
  // A new layer for the year: what the one before gave up is not told over it (Copilot's review of PR #7).
  tiles.renewed(at)
  return createImageTileLayer({
    geometry: year.relief.geometry,
    meta: year.imageTiles,
    store: tiles.store,
    tints: { levels: year.tintLevels, depths: year.bandDepths },
    tint: {
      map: year.texture,
      land: landTexturesOf(context),
      mode: dev.texture.politicalMode,
      strength: dev.texture.politicalStrength,
    },
    plane: [WORLD_WIDTH, meshWorldDepth(year.heightmap.meta, WORLD_WIDTH)],
    stops: TIER_STOPS,
    load: (tile) => tiles.load(at, tile),
    landed: tiles.landed,
    giveUp: (error) => {
      tiles.giveUp(at, error)
    },
    now: tiles.now,
    frameTiles: tiles.frameTiles,
  })
}

/**
 * Lay an authored year's territories on the relief from its image tiles, or clear them when the texture carries the
 * colour (a payload year, or the panel's switch off).
 *
 * Drawn over the relief mesh on screen — its very geometry — so a new relief asks for new fills; and composited onto
 * the texture on screen, which `setTexture` keeps current. The layer holds no tile when built: the frames fetch those
 * the camera looks at (`followTiles`).
 * @param context - the layers and what they read
 * @returns whether a layer was built; `false` when the texture carries the colour, or something is not in yet — said
 */
export function rebuildFills(context: LayerContext): boolean {
  // Clear the fills, the tribes and the hatches on screen; the last two are rebuilt with the fills, at the end.
  const { scene, dev, sources, handles } = context
  clearTints(scene, handles)
  // The farthest tiles fetched with the year, taken whatever this build does: placed now, or never.
  const seed = context.tileSeed
  context.tileSeed = null
  // Nothing to draw when the texture carries the colour.
  if (!paintsExactFills(dev, sources)) {
    dropSeed(seed)
    return false
  }
  const year = yearToTile(context)
  if (typeof year === 'string') {
    // The bake has already dropped the tint for this year, so no fill means no colour at all: said, not
    // swallowed (rules/error-handling.md).
    console.warn(
      `[atlas] exact fills asked for, but ${year} is not in yet — the year shows uncoloured until the next rebuild.`
    )
    dropSeed(seed)
    return false
  }
  const { relief, regionSet, heightmap } = year
  handles.fills = tileLayerOf(context, year)
  placeSeed(seed, handles.fills, year.imageTiles)
  handles.fills.object.scale.setY(relief.scale.y)
  scene.add(handles.fills.object)
  // The tribes are laid on the relief's grid, over the same regions; the overlaps hatched over both.
  const { segX, segY } = meshVertexGrid(heightmap.meta, dev.relief.segments)
  rebuildTribes(context, { segX, segY }, regionSet.regions)
  rebuildHatches(context, { segX, segY })
  return true
}

/**
 * Tell the year on screen where the camera looks, so its tiles in frame are fetched; then, once it holds them all, the
 * years set aside, the one the reader heads for first (ATLAS-640) — each in turn once the one before is whole, so the
 * map shown never waits for a date ahead, and a nearer date never for a farther one. Each frame.
 * @param context - the layers and what they read
 * @param zoom - the camera's zoom, `[0, 1]`
 * @param ahead - the countries' layers of the years set aside, the one the reader heads for first
 */
export function followTiles(
  context: LayerContext,
  zoom: number,
  ahead: readonly ImageTileLayer[]
): void {
  const { handles, sources } = context
  const ground = context.groundView()
  if (handles.fills === null || ground === null || sources.heightmap === null) return
  const depth = meshWorldDepth(sources.heightmap.meta, WORLD_WIDTH)
  followInTurn(handles.fills, ahead, tileViewOf(ground, { width: WORLD_WIDTH, depth }), zoom)
}

/**
 * The map shown told where the camera looks, then each map kept ready in turn — every one told its rank and frame each
 * time, so a map that was shown keeps no rank it no longer has (review QUAL-002); each fetches only once the one before
 * it lacks no tile.
 * @param shown - the countries' layer of the map shown, rank `0`
 * @param ahead - those of the maps kept ready, the one the reader heads for first — ranks `1`, `2`…
 * @param view - the camera's view of the map
 * @param zoom - the camera's zoom, `[0, 1]`
 */
export function followInTurn(
  shown: Pick<ImageTileLayer, 'follow'>,
  ahead: readonly Pick<ImageTileLayer, 'follow'>[],
  view: TileView,
  zoom: number
): void {
  let missing = shown.follow(view, zoom, 0, true)
  ahead.forEach((fills, index) => {
    const lacks = fills.follow(view, zoom, index + 1, missing === 0)
    if (missing === 0) missing = lacks
  })
}
