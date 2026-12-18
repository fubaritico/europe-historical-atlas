/**
 * **The image tiles held on the GPU, for every map at once** (`files/plans/atlas/image-tiles.md` § 5: _the cache counts
 * tiles_): one texture of a fixed number of layers, shared by every year's layer — so the memory the tiles cost does
 * not grow with the number of maps, whether three or two hundred are kept ready.
 *
 * Each year's layer opens a **page** in it: a small texture telling each of its tiles its layer — one byte, `0` for a
 * tile not held. **Each page has a rank and a frame** (ATLAS-640, the cache across dates): rank `0` the map shown, `1`,
 * `2`… the maps kept ready around it, the nearest first; its frame, the tiles the camera wants of it now. A tile placed
 * takes a free layer; else, of any page, a tile out of its page's frame, the one used longest ago; else a tile in the
 * frame of a page ranked after the one placing, the farthest rank first. **Never a farthest tier's tile** — every map
 * kept ready keeps its net (review ARCH-001) — **nor a tile in frame of the page placing or of a page ranked before
 * it**: a date prepared ahead never takes the shown map's tiles, nor a nearer date's. The page that loses a tile has its
 * byte cleared, so its shader reads the tier above there, never another map's pixels. Full of tiles it cannot let go,
 * the store places nothing — said by the layer, the tile tried again later.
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
   * Where the page stands this frame: its rank among the maps and the tiles the camera wants of it.
   * @param frame - its tiles in frame, never let go for a page of the same rank or after
   * @param rank - `0` for the map shown, then the maps kept ready, the nearest first
   * @throws when the rank is not a whole number of at least nought — a caller's defect
   */
  readonly follow: (frame: ReadonlySet<string>, rank: number) => void
  /**
   * How many tiles this page could place now, letting go only what its rank allows — counted for a tile in frame, never
   * for its net, which may take more (`take`, review QUAL-003): the count errs on the side of fetching less.
   * @returns the free layers and the layers it may take
   */
  readonly room: () => number
  /**
   * Place a tile.
   * @param key - the tile's key
   * @param image - the tile, sent to the GPU and let go — or let go at once when it is already held
   * @returns `false` when every layer holds a tile to keep — nothing placed: the image is then the caller's to let go
   * @throws when the image is not a tile's size, or the page is closed — the image the caller's to let go
   */
  readonly place: (key: string, image: TileImage) => boolean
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

/** Where a page stands: its rank and its frame. */
interface Standing {
  /** `0` for the map shown, then the maps kept ready; `Infinity` for a page never followed. */
  rank: number
  /** Its tiles in frame. */
  frame: ReadonlySet<string>
}

/**
 * How dear a held tile is to a page that wants its layer — the lowest let go first.
 * @param held - the tile and its page
 * @param standing - each page's rank and frame
 * @param placer - the page placing
 * @param net - whether the tile placed is of the farthest tier: a map's net takes what the map shown's frame does not
 *   hold, whatever the rank of its page (review QUAL-003 — a map just prepared has none yet)
 * @returns `0` for a tile out of its page's frame; between `1` and `2` for one in frame of a page ranked after the
 *   placer, the farther the lower; `null` when it is never let go for this placer
 */
export function evictionCost(
  held: Holder,
  standing: ReadonlyMap<number, Standing>,
  placer: number,
  net = false
): number | null {
  // The farthest tier of any map — its net: never let go.
  if (parseTileKey(held.key)[0] === 0) return null
  const owner = standing.get(held.page)
  if (!owner?.frame.has(held.key)) return 0
  const mine = net ? 0 : (standing.get(placer)?.rank ?? Infinity)
  if (held.page === placer || owner.rank <= mine) return null
  return 1 + 1 / (1 + owner.rank)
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
   * A layer for a new tile: a free one, or the cheapest to let go whose tile may go, that tile let go.
   * @param page - the new tile's page
   * @param key - the new tile
   * @returns the layer and the tile let go for it; `null` when every layer holds a tile to keep
   */
  readonly take: (page: number, key: string) => { layer: number; gone: Holder | null } | null
  /**
   * How many layers a page could take now.
   * @param page - the page
   * @returns the free layers and those whose tile it may let go
   */
  readonly room: (page: number) => number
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
 * The layer to let go for a new tile: the cheapest by {@link evictionCost}, the one used longest ago among equals.
 * @param book - which tile each layer holds, and when each was used last
 * @param book.holder - the tile each layer holds
 * @param book.used - when each layer was used last
 * @param standing - each page's rank and frame
 * @param page - the page placing
 * @param net - whether the tile placed is of the farthest tier, a map's net
 * @returns the layer; `-1` when every layer holds a tile to keep
 */
function cheapestLayer(
  book: { holder: readonly (Holder | null)[]; used: readonly number[] },
  standing: ReadonlyMap<number, Standing>,
  page: number,
  net: boolean
): number {
  let found = -1
  let best = Infinity
  let when = Infinity
  book.holder.forEach((held, layer) => {
    if (held === null) return
    const cost = evictionCost(held, standing, page, net)
    if (cost === null) return
    const used = book.used[layer] ?? 0
    if (cost < best || (cost === best && used < when)) {
      best = cost
      when = used
      found = layer
    }
  })
  return found
}

/**
 * The book of a store of so many layers.
 * @param capacity - the layers
 * @param standing - each open page's rank and frame
 * @returns the book
 */
function layerBook(capacity: number, standing: ReadonlyMap<number, Standing>): LayerBook {
  const holder: (Holder | null)[] = Array.from({ length: capacity }, () => null)
  const layers = new Map<string, number>()
  const used: number[] = Array.from({ length: capacity }, () => 0)
  let clock = 0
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
    take: (page, key) => {
      const empty = holder.indexOf(null)
      const net = parseTileKey(key)[0] === 0
      const layer = empty >= 0 ? empty : cheapestLayer({ holder, used }, standing, page, net)
      if (layer < 0) return null
      const gone = holder[layer] ?? null
      free(layer)
      holder[layer] = { page, key }
      layers.set(id(page, key), layer)
      used[layer] = clock += 1
      return { layer, gone }
    },
    room: (page) =>
      holder.filter((held) => held === null || evictionCost(held, standing, page) !== null).length,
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
  /** Each open page's rank and frame. */
  readonly standing: Map<number, Standing>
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
  const { tiles, book, open, standing, tilePx, upload } = parts
  return {
    pages: grid.pages,
    rows: grid.rows,
    holds: (key) => book.layerOf(page, key) !== undefined,
    touch: (key) => {
      book.touch(page, key)
    },
    follow: (frame, rank) => {
      if (!Number.isInteger(rank) || rank < 0)
        throw new Error(`image tiles: a page ranked ${String(rank)} — a whole number from nought`)
      const mine = standing.get(page)
      if (mine === undefined) return
      mine.frame = frame
      mine.rank = rank
    },
    room: () => (open.has(page) ? book.room(page) : 0),
    place: (key, image) => {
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
      const taken = book.take(page, key)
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
      standing.delete(page)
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
  // Each open page's rank and frame, read by the book to choose the tile let go.
  const standing = new Map<number, Standing>()
  const book = layerBook(capacity, standing)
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
      standing.set(page, { rank: Infinity, frame: new Set() })
      return pageIn({ tiles, book, open, standing, tilePx, upload: shape.upload }, page, grid)
    },
    dispose: () => {
      tiles.dispose()
    },
  }
}
