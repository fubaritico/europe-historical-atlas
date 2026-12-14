/**
 * **The image tiles held on the GPU, for every map at once** (`files/plans/atlas/image-tiles.md` § 5: _the cache counts
 * tiles_): one texture of a fixed number of layers, shared by every year's layer — so the memory the tiles cost does
 * not grow with the number of maps, whether three or two hundred are kept ready.
 *
 * Each year's layer opens a **page** in it: a small texture telling each of its tiles its layer — one byte, `0` for a
 * tile not held. A tile placed takes a free layer, or the one used longest ago — of any page — that is neither in frame
 * of the page placing nor of a farthest tier: **every map kept ready keeps its net** (review ARCH-001), so a map set
 * aside comes back with its countries, and a map prepared in the background never takes the shown map's. The page that
 * loses a tile has its byte cleared, so its shader reads the tier above there, never another map's pixels. Full of
 * tiles it cannot let go, the store places nothing — said by the layer, the tile tried again later.
 *
 * **The page keeps no copy of the tiles** (the dev, 2026-12-14): the texture is only allocated on the GPU, and each tile
 * goes there as the browser decoded it, through an injected upload (`app/tileUpload`).
 */

import {
  DataArrayTexture,
  DataTexture,
  NearestFilter,
  RGBAFormat,
  RedFormat,
  UnsignedByteType,
} from 'three'

import { parseTileKey } from './tileFrame'

/** A tile as the browser decoded it, ready to send to the GPU — let go by the upload. */
export type TileImage = ImageBitmap

/**
 * How a tile is sent to a layer of the tiles' texture — the renderer's, handed by the composition root.
 * @param tiles - the tiles' texture
 * @param layer - the layer
 * @param image - the tile
 */
export type TileUpload = (tiles: DataArrayTexture, layer: number, image: TileImage) => void

/** The most tiles a store holds: a page's byte is a layer plus one. */
export const MAX_CAPACITY = 255

/** A tier's grid of tiles. */
export interface TileGridShape {
  /** Tiles across. */
  readonly tilesX: number
  /** Tiles down. */
  readonly tilesY: number
}

/** The tiles of one year's layer in the shared store. */
export interface TilePage {
  /** The page: a tier's grid under the other's, each byte a tile's layer plus one. */
  readonly pages: DataTexture
  /** The row each tier's grid starts at in the page. */
  readonly rows: readonly number[]
  /**
   * Whether a tile of this page is held.
   * @param key - the tile's key, {@link tileKey}
   * @returns `true` when it is on the GPU
   */
  readonly holds: (key: string) => boolean
  /**
   * Mark a tile of this page used now, so it is among the last let go.
   * @param key - the tile's key
   */
  readonly touch: (key: string) => void
  /**
   * Place a tile.
   * @param key - the tile's key
   * @param image - the tile, sent to the GPU and let go — or let go at once when it is already held
   * @param keep - this page's tiles not to let go for it — those in frame
   * @returns `false` when every layer holds a tile to keep — nothing placed: the image is then the caller's to let go
   * @throws when the image is not a tile's size, or the page is closed — the image the caller's to let go
   */
  readonly place: (key: string, image: TileImage, keep: ReadonlySet<string>) => boolean
  /** Let go of every tile of this page and free its page texture; the shared tiles stay. */
  readonly close: () => void
}

/** The store shared by every year's layer. */
export interface TileStore {
  /** The tiles, a layer each. */
  readonly tiles: DataArrayTexture
  /** Pixels along a tile's side. */
  readonly tilePx: number
  /** How many tiles are held at once. */
  readonly capacity: number
  /**
   * Open a page for a year's tiers.
   * @param tiers - the tiers' grids, the farthest first
   * @returns the page
   */
  readonly openPage: (tiers: readonly TileGridShape[]) => TilePage
  /** Free the shared texture — once every page is closed, at the map's teardown. */
  readonly dispose: () => void
}

/**
 * The tiles' texture: so many layers, read pixel for pixel — only allocated on the GPU, its tiles sent one by one, no
 * copy kept in the page (three: `dataReady` false allocates with `texStorage3D` and uploads nothing).
 * @param tilePx - a tile's side
 * @param capacity - how many layers
 * @returns the texture
 */
function tilesTexture(tilePx: number, capacity: number): DataArrayTexture {
  const tiles = new DataArrayTexture(null, tilePx, tilePx, capacity)
  tiles.format = RGBAFormat
  tiles.type = UnsignedByteType
  tiles.magFilter = NearestFilter
  tiles.minFilter = NearestFilter
  tiles.generateMipmaps = false
  tiles.source.dataReady = false
  tiles.needsUpdate = true
  return tiles
}

/** A page's texture, its bytes, and where a tile's byte is. */
interface PageGrid {
  /** The texture. */
  readonly pages: DataTexture
  /** Its bytes. */
  readonly data: Uint8Array
  /** The row each tier starts at. */
  readonly rows: number[]
  /**
   * Where a tile's byte is.
   * @param key - the tile's key
   * @returns its index in {@link PageGrid.data}
   */
  readonly at: (key: string) => number
}

/**
 * The page: every tier's grid of tiles, one under the other, a byte a tile.
 * @param tiers - the tiers' grids, the farthest first
 * @returns the page
 */
function pageGrid(tiers: readonly TileGridShape[]): PageGrid {
  const rows: number[] = []
  let height = 0
  for (const tier of tiers) {
    rows.push(height)
    height += tier.tilesY
  }
  const width = Math.max(1, ...tiers.map((tier) => tier.tilesX))
  const data = new Uint8Array(width * Math.max(1, height))
  const pages = new DataTexture(data, width, Math.max(1, height), RedFormat, UnsignedByteType)
  pages.needsUpdate = true
  const at = (key: string): number => {
    const [tier, tx, ty] = parseTileKey(key)
    return ((rows[tier] ?? 0) + ty) * width + tx
  }
  return { pages, data, rows, at }
}

/** Who holds a layer: the page and the tile. */
interface Holder {
  /** The page's number. */
  readonly page: number
  /** The tile's key within it. */
  readonly key: string
}

/** Which tile each layer holds, and when each was used last. */
interface LayerBook {
  /**
   * The layer a page's tile is in.
   * @param page - the page
   * @param key - the tile
   * @returns the layer, or `undefined` when not held
   */
  readonly layerOf: (page: number, key: string) => number | undefined
  /**
   * Mark a held tile used now.
   * @param page - the page
   * @param key - the tile
   */
  readonly touch: (page: number, key: string) => void
  /**
   * A layer for a new tile: a free one, or the one used longest ago whose tile is not kept, that tile let go.
   * @param page - the new tile's page
   * @param key - the new tile
   * @param keep - the new tile's page's tiles not to let go
   * @returns the layer and the tile let go for it; `null` when every layer holds a tile to keep
   */
  readonly take: (
    page: number,
    key: string,
    keep: ReadonlySet<string>
  ) => { layer: number; gone: Holder | null } | null
  /**
   * Let go of every tile of a page.
   * @param page - the page
   */
  readonly release: (page: number) => void
  /**
   * Let go of one tile — taken for a tile that never reached the GPU.
   * @param page - the page
   * @param key - the tile
   */
  readonly drop: (page: number, key: string) => void
}

const id = (page: number, key: string): string => `${String(page)}:${key}`

/**
 * The layer to let go for a new tile: the one used longest ago whose tile is neither in frame of the page placing nor
 * of a farthest tier — every map kept ready keeps its net.
 * @param book - which tile each layer holds, and when each was used last
 * @param book.holder - the tile each layer holds
 * @param book.used - when each layer was used last
 * @param page - the page placing
 * @param keep - its tiles in frame
 * @returns the layer; `-1` when every layer holds a tile to keep
 */
function oldestLayer(
  book: { holder: readonly (Holder | null)[]; used: readonly number[] },
  page: number,
  keep: ReadonlySet<string>
): number {
  let found = -1
  let when = Infinity
  book.holder.forEach((held, layer) => {
    // A tile in frame of the page placing, or the farthest tier of any map — its net: never let go for another.
    if (held === null || (held.page === page && keep.has(held.key))) return
    if (parseTileKey(held.key)[0] === 0) return
    if ((book.used[layer] ?? 0) < when) {
      when = book.used[layer] ?? 0
      found = layer
    }
  })
  return found
}

/**
 * The book of a store of so many layers.
 * @param capacity - the layers
 * @returns the book
 */
function layerBook(capacity: number): LayerBook {
  const holder: (Holder | null)[] = Array.from({ length: capacity }, () => null)
  const layers = new Map<string, number>()
  const used: number[] = Array.from({ length: capacity }, () => 0)
  let clock = 0
  const oldest = (page: number, keep: ReadonlySet<string>): number =>
    oldestLayer({ holder, used }, page, keep)
  const free = (layer: number): void => {
    const held = holder[layer]
    if (held === null || held === undefined) return
    layers.delete(id(held.page, held.key))
    holder[layer] = null
  }
  return {
    layerOf: (page, key) => layers.get(id(page, key)),
    touch: (page, key) => {
      const layer = layers.get(id(page, key))
      if (layer !== undefined) used[layer] = clock += 1
    },
    take: (page, key, keep) => {
      const empty = holder.indexOf(null)
      const layer = empty >= 0 ? empty : oldest(page, keep)
      if (layer < 0) return null
      const gone = holder[layer] ?? null
      free(layer)
      holder[layer] = { page, key }
      layers.set(id(page, key), layer)
      used[layer] = clock += 1
      return { layer, gone }
    },
    release: (page) => {
      holder.forEach((held, layer) => {
        if (held?.page === page) free(layer)
      })
    },
    drop: (page, key) => {
      const layer = layers.get(id(page, key))
      if (layer !== undefined) free(layer)
    },
  }
}

/** What a page works on: the shared texture, its book, the open pages, a tile's bytes. */
interface StoreParts {
  /** The tiles' texture. */
  readonly tiles: DataArrayTexture
  /** Which tile each layer holds. */
  readonly book: LayerBook
  /** Each open page's bytes, so a layer taken from one page clears its byte there. */
  readonly open: Map<number, PageGrid>
  /** A tile's side, pixels. */
  readonly tilePx: number
  /** How a tile is sent to its layer. */
  readonly upload: TileUpload
}

/**
 * Clear the byte of a tile let go, in its page, when that page is still open.
 * @param open - the open pages
 * @param gone - the tile let go, if any
 */
function clearGone(open: Map<number, PageGrid>, gone: Holder | null): void {
  if (gone === null) return
  const grid = open.get(gone.page)
  if (grid === undefined) return
  grid.data[grid.at(gone.key)] = 0
  grid.pages.needsUpdate = true
}

/**
 * A page of the store.
 * @param parts - the store's texture, book, open pages and tile size
 * @param page - the page's number
 * @param grid - its bytes
 * @returns the page
 */
function pageIn(parts: StoreParts, page: number, grid: PageGrid): TilePage {
  const { tiles, book, open, tilePx, upload } = parts
  return {
    pages: grid.pages,
    rows: grid.rows,
    holds: (key) => book.layerOf(page, key) !== undefined,
    touch: (key) => {
      book.touch(page, key)
    },
    place: (key, image, keep) => {
      if (!open.has(page)) throw new Error(`image tiles: tile ${key} placed in a closed page`)
      if (book.layerOf(page, key) !== undefined) {
        // Already held: the second picture is let go.
        image.close()
        return true
      }
      if (image.width !== tilePx || image.height !== tilePx)
        throw new Error(
          `image tiles: tile ${key} is ${String(image.width)} × ${String(image.height)}, not ${String(tilePx)} px`
        )
      const taken = book.take(page, key, keep)
      if (taken === null) return false
      clearGone(open, taken.gone)
      try {
        upload(tiles, taken.layer, image)
      } catch (error: unknown) {
        // Never reached the GPU: its layer is free again, never held for a tile that is not there (review ARCH-001).
        book.drop(page, key)
        throw error
      }
      grid.data[grid.at(key)] = taken.layer + 1
      grid.pages.needsUpdate = true
      return true
    },
    close: () => {
      if (!open.delete(page)) return
      book.release(page)
      grid.pages.dispose()
    },
  }
}

/**
 * Build an empty store.
 * @param shape - the tiles' side, how many are held at once (1 to 255: a page's byte is a layer plus one), and how a
 *   tile is sent to the GPU
 * @param shape.tilePx - pixels along a tile's side
 * @param shape.upload - how a tile is sent to its layer
 * @param shape.capacity - how many tiles are held at once
 * @returns the store
 */
export function createTileStore(shape: {
  tilePx: number
  capacity: number
  upload: TileUpload
}): TileStore {
  const capacity = Math.floor(shape.capacity)
  // A page's byte is a layer plus one: past 255 layers it cannot tell them — a setting's defect, said, never clamped
  // (review ARCH-003).
  if (capacity < 1 || capacity > MAX_CAPACITY)
    throw new Error(
      `image tiles: a store of ${String(shape.capacity)} tiles — 1 to ${String(MAX_CAPACITY)}, a page's byte is a layer plus one`
    )
  const { tilePx } = shape
  const tiles = tilesTexture(tilePx, capacity)
  const book = layerBook(capacity)
  // Each open page's bytes, so a layer taken from one page clears its byte there.
  const open = new Map<number, PageGrid>()
  let next = 1
  return {
    tiles,
    tilePx,
    capacity,
    openPage: (tierShapes) => {
      const page = next++
      const grid = pageGrid(tierShapes)
      open.set(page, grid)
      return pageIn({ tiles, book, open, tilePx, upload: shape.upload }, page, grid)
    },
    dispose: () => {
      tiles.dispose()
    },
  }
}
