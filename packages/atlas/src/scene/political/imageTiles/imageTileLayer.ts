/**
 * **The territories laid on the relief by pictures, not triangles** (`files/plans/atlas/image-tiles.md`, the dev,
 * 2026-12-14: _« faut aller jusqu'au bout de ce procédé »_). A year is a pyramid of tiers of tiles painted at the build
 * (`core/pipeline/imageTiles`): each pixel its territory and its distances to the edge of its colour block. The relief's
 * own geometry is drawn a second time with this material (`imageTileShader`): nothing is cut, nothing is laid per
 * vertex — a tile placed is one layer uploaded in the store all the maps share (`tileCache`) and one byte of the year's
 * page.
 *
 * Each frame the layer is told where the camera looks (`follow`): the tier its zoom stands at, and the tiles it wants
 * fetched, each at the tier its distance to the camera calls for (`tileFrame`, `tileFetcher`). **A map kept ready
 * follows the camera too** (ATLAS-640), with its rank among the maps: it fetches no more tiles than the store has room
 * for at its rank, so it never takes the shown map's tiles nor a nearer date's — and so never fetches a tile it could
 * not place.
 */

import { DataTexture, Mesh, RGBAFormat, ShaderMaterial, UnsignedByteType } from 'three'

import { tierLevels } from '@europe-historical-atlas/core/pipeline/imageTiles'

import {
  FILL_POLYGON_OFFSET,
  FILL_RENDER_ORDER,
  MODE_INDEX,
  landUniforms,
  setUniform,
} from '../tintOnRelief'

import {
  IMAGE_TILE_TIERS,
  IMAGE_TILE_VERTEX_SHADER,
  imageTileFragmentShader,
} from './imageTileShader'
import { createTileFetcher } from './tileFetcher'
import { tierAt, tileKey, wantedTiles } from './tileFrame'

import type { TileImage, TilePage, TileStore } from './tileCache'
import type { TileLoadError } from './tileFetcher'
import type { TileAt, TileView } from './tileFrame'
import type { TintLook } from '../tintOnRelief'
import type { ImageTilesMeta } from '@europe-historical-atlas/core/pipeline/imageTiles'
import type { BlendMode } from '@europe-historical-atlas/core/pipeline/terrainOptions'
import type { RgbColor } from '@europe-historical-atlas/core/utils/color'
import type { BufferGeometry, Texture } from 'three'

/** The territories' look, by the index the tiles carry less one. */
export interface ImageTileTints {
  /** Each display level's tint of each territory, level 0 first; `null` for one not painted at that level. */
  readonly levels: readonly (readonly (RgbColor | null)[])[]
  /** Each territory's depth of homage: `0` for a sovereign. */
  readonly depths: readonly number[]
}

/** What a year's layer is built from. */
export interface ImageTileLayerDeps {
  /** The relief's geometry, drawn a second time: the layer never frees it. */
  readonly geometry: BufferGeometry
  /** The year's tiles. */
  readonly meta: ImageTilesMeta
  /** The store every map's tiles share. */
  readonly store: TileStore
  /** The territories' tints and depths of homage. */
  readonly tints: ImageTileTints
  /** The terrain, the blend and the land mask, as the fills read them. */
  readonly tint: TintLook
  /** The map plane's world width and depth. */
  readonly plane: readonly [number, number]
  /** Each tier's zoom stop, the farthest first — the levels of detail's. */
  readonly stops: readonly number[]
  /**
   * Fetch one of the year's tiles.
   * @param at - the tile
   * @returns the tile, decoded by the browser
   * @throws a `TileLoadError`
   */
  readonly load: (at: TileAt) => Promise<TileImage>
  /** A tile placed: the map must be drawn again. */
  readonly landed: () => void
  /**
   * A tile given up, said once per layer — the tier above it stays where it should be.
   * @param error - its last failure
   */
  readonly giveUp: (error: TileLoadError) => void
  /**
   * The time, ms.
   * @returns now
   */
  readonly now: () => number
  /** The most tiles in frame at once, past the farthest tier's (`tileFrame.wantedTiles`'s budget). */
  readonly frameTiles: number
}

/** A year's layer: one mesh over the relief's geometry, what the zoom and the camera change. */
export interface ImageTileLayer {
  /** What is added to the scene, scaled as the relief is. */
  readonly object: Mesh<BufferGeometry, ShaderMaterial>
  /**
   * Hang the terrain the tints blend over.
   * @param map - the baked texture
   */
  readonly setMap: (map: Texture) => void
  /**
   * Retune the blend.
   * @param mode - how the tint blends over the terrain
   * @param strength - how much of the blended colour is kept
   */
  readonly setLook: (mode: BlendMode, strength: number) => void
  /**
   * Show the levels of homage the zoom calls for.
   * @param detail - the display level, continuous
   */
  readonly setDetail: (detail: number) => void
  /**
   * Place a tile fetched before the layer was built — the farthest tier, fetched with the year — at once.
   * @param at - the tile
   * @param image - the tile
   * @throws when the image is not a tile's
   */
  readonly seed: (at: TileAt, image: TileImage) => void
  /**
   * Where the camera looks this frame: the tier read, the tiles fetched.
   * @param view - the camera's view of the map
   * @param zoom - the camera's zoom, `[0, 1]`
   * @param rank - `0` for the map shown; `1`, `2`… for the maps kept ready, the nearest first
   * @param fetch - whether it fetches what it lacks; `false` tells the store its rank and frame only — a map kept ready
   *   waits for the nearer ones to be whole, its standing still told every frame (review QUAL-002)
   * @returns how many tiles in frame are not held yet, a tile given up not counted — `0` when the year is whole where the
   *   camera looks, as far as it can be
   */
  readonly follow: (view: TileView, zoom: number, rank: number, fetch: boolean) => number
  /** Stop fetching, let go of the year's tiles, free the material and the textures; the geometry is the relief's. */
  readonly dispose: () => void
}

/**
 * The territories' tints as a texture: a row a level — the tint, alpha `255` painted, `0` not — then a row saying whether
 * each is a sovereign.
 * @param look - the tints and the depths of homage
 * @returns the texture
 */
export function tintTexture(look: ImageTileTints): DataTexture {
  const count = Math.max(1, look.depths.length, ...look.levels.map((level) => level.length))
  const rows = look.levels.length + 1
  const data = new Uint8Array(count * rows * 4)
  look.levels.forEach((tints, level) => {
    tints.forEach((tint, index) => {
      if (tint !== null) data.set([tint.r, tint.g, tint.b, 255], (level * count + index) * 4)
    })
  })
  look.depths.forEach((depth, index) => {
    data[(look.levels.length * count + index) * 4] = depth === 0 ? 255 : 0
  })
  const texture = new DataTexture(data, count, rows, RGBAFormat, UnsignedByteType)
  texture.needsUpdate = true
  return texture
}

/**
 * The material: the fills' blend and band, over the tiles the store holds for this year.
 * @param deps - the year's tiles, the store, the terrain and the blend, the plane
 * @param page - the year's page in the store
 * @param tints - the tints' texture
 * @returns the material
 */
function imageTileMaterial(
  deps: ImageTileLayerDeps,
  page: TilePage,
  tints: DataTexture
): ShaderMaterial {
  const { meta, tint } = deps
  return new ShaderMaterial({
    uniforms: {
      map: { value: tint.map },
      strength: { value: tint.strength },
      mode: { value: MODE_INDEX[tint.mode] },
      ...landUniforms(tint.land),
      plane: { value: [...deps.plane] },
      tiles: { value: deps.store.tiles },
      pages: { value: page.pages },
      tints: { value: tints },
      tierRow: { value: [...page.rows] },
      tierGrid: { value: meta.tiers.flatMap((tier) => [tier.tilesX, tier.tilesY]) },
      tierTile: {
        value: meta.tiers.flatMap((tier) => [
          tier.tileCells * meta.cellU,
          tier.tileCells * meta.cellV,
        ]),
      },
      tilePx: { value: deps.store.tilePx },
      bandKm: { value: meta.bandKm },
      tier: { value: 0 },
      detail: { value: 0 },
    },
    vertexShader: IMAGE_TILE_VERTEX_SHADER,
    fragmentShader: imageTileFragmentShader(deps.tints.levels.length),
    polygonOffset: true,
    polygonOffsetFactor: FILL_POLYGON_OFFSET.factor,
    polygonOffsetUnits: FILL_POLYGON_OFFSET.units,
    depthWrite: false,
  })
}

/**
 * Refuse a year's tiles the shader cannot read.
 * @param meta - the year's tiles
 * @param store - the store
 * @throws when the pyramid has another number of tiers than the shader reads, or a tier another pixel size than the
 *   store's
 */
function refuseUnreadable(meta: ImageTilesMeta, store: TileStore): void {
  if (meta.tiers.length !== IMAGE_TILE_TIERS)
    throw new Error(
      `image tiles: ${String(meta.tiers.length)} tiers, the shader reads ${String(IMAGE_TILE_TIERS)}`
    )
  if (meta.tiers.some((tier) => tier.tilePx !== store.tilePx))
    throw new Error(`image tiles: a tier is not of the store's ${String(store.tilePx)} px`)
}

/** A year's tiles followed: placed, fetched for the camera, stopped. */
interface TileFollower {
  /**
   * Place a tile — the image let go whatever comes of it: sent, or closed when it is not placed.
   * @param at - the tile
   * @param image - the tile
   * @returns `false` when the store had no room — every tile in it in frame, or a map's net
   */
  readonly place: (at: TileAt, image: TileImage) => boolean
  /**
   * Where the camera looks: the tier read, the tiles fetched.
   * @param view - the camera's view of the map
   * @param zoom - the camera's zoom
   * @param rank - the map's rank, `0` for the one shown
   * @param fetch - whether it fetches what it lacks
   * @returns how many tiles in frame are not held yet, a tile given up not counted
   */
  readonly follow: (view: TileView, zoom: number, rank: number, fetch: boolean) => number
  /** Stop fetching. */
  readonly stop: () => void
}

/**
 * How a year's tile is placed in its page: the picture let go whatever comes of it — sent, or closed when it is not
 * placed — and no room said once a layer, never at every frame (review QUAL-001).
 * @param page - the year's page, its rank and frame telling the store what it may let go
 * @returns the placing: `false` when the store had no room — the tile is tried again after a wait
 * @throws what the page throws — a picture not a tile's size — once the picture is let go
 */
function placing(page: TilePage): (at: TileAt, image: TileImage) => boolean {
  let toldNoRoom = false
  return ([tier, tx, ty], image) => {
    const key = tileKey(tier, tx, ty)
    let placed: boolean
    try {
      placed = page.place(key, image)
    } catch (error: unknown) {
      // Refused — not a tile's size: the picture let go before the refusal goes on (review QUAL-002).
      image.close()
      throw error
    }
    if (placed) return true
    // Not placed: let go — fetched again after the wait, from the browser's cache.
    image.close()
    if (!toldNoRoom)
      console.warn(
        `[atlas] image tiles: no room for ${key} — every tile held is in frame or a map's net`
      )
    toldNoRoom = true
    return false
  }
}

/**
 * The year's tiles followed: the tiles in frame kept, the others fetched as the camera asks, a tile given up said once.
 * @param deps - the layer's collaborators
 * @param page - the year's page in the store
 * @param material - the layer's material, whose tier is set
 * @returns the follower
 */
function tileFollower(
  deps: ImageTileLayerDeps,
  page: TilePage,
  material: ShaderMaterial
): TileFollower {
  let toldGiveUp = false
  const place = placing(page)
  const fetcher = createTileFetcher({
    load: deps.load,
    now: deps.now,
    place: (at, image) => {
      if (!place(at, image)) return false
      deps.landed()
      return true
    },
    giveUp: (_at, error) => {
      if (toldGiveUp) return
      toldGiveUp = true
      deps.giveUp(error)
    },
  })
  return {
    place,
    follow: (view, zoom, rank, fetch) => {
      const tier = tierAt(zoom, deps.stops)
      setUniform(material, 'tier', tier, 'image tiles')
      // Never coarser than the tier of the level shown: its tiles alone hold that level's bands (ATLAS-735).
      const floor = tierLevels(tier, deps.tints.levels.length).level
      const wanted = wantedTiles(deps.meta, tier, view, deps.frameTiles, floor)
      const keys = wanted.map(([k, tx, ty]) => tileKey(k, tx, ty))
      page.follow(new Set(keys), rank)
      for (const key of keys) page.touch(key)
      // The map shown asks for all it wants; a map kept ready, no more than it could place — never a tile fetched to
      // be closed for want of room, again and again. The tiles in flight hold their place already (Copilot's review of
      // PR #7): two asked for one place, the second would be decoded only to be closed.
      let allowed = !fetch ? 0 : rank === 0 ? Infinity : page.room() - fetcher.inFlight()
      let missing = 0
      wanted.forEach((at, index) => {
        const key = keys[index] ?? ''
        // A tile given up never comes: counted, it would hold every farther map back (review ARCH-003).
        if (page.holds(key) || fetcher.gaveUp(key)) return
        missing += 1
        // In flight, its place is counted already.
        if (fetcher.flies(key)) return
        if (allowed <= 0) return
        allowed -= 1
        fetcher.want(at, false)
      })
      return missing
    },
    stop: fetcher.stop,
  }
}

/**
 * Build a year's layer over the relief's geometry, holding no tile yet: the first frames fetch them.
 * @param deps - what it is built from
 * @returns the layer
 * @throws when the year's tiles are not what the shader and the store read
 */
export function createImageTileLayer(deps: ImageTileLayerDeps): ImageTileLayer {
  const { meta, store } = deps
  refuseUnreadable(meta, store)
  const page = store.openPage(meta.tiers)
  const tints = tintTexture(deps.tints)
  const material = imageTileMaterial(deps, page, tints)
  const object = new Mesh(deps.geometry, material)
  object.renderOrder = FILL_RENDER_ORDER
  const follower = tileFollower(deps, page, material)
  return {
    object,
    setMap: (map) => {
      setUniform(material, 'map', map, 'image tiles')
    },
    setLook: (mode, strength) => {
      setUniform(material, 'mode', MODE_INDEX[mode], 'image tiles')
      setUniform(material, 'strength', strength, 'image tiles')
    },
    setDetail: (detail) => {
      setUniform(material, 'detail', detail, 'image tiles')
    },
    seed: (at, image) => {
      follower.place(at, image)
    },
    follow: follower.follow,
    dispose: () => {
      follower.stop()
      page.close()
      material.dispose()
      tints.dispose()
    },
  }
}
