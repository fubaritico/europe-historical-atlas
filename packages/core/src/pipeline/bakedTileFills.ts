/**
 * **A year's fills written by the build, tile by tile, ready to lay** (ATLAS-638, the dev, 2026-12-05: *"everything
 * must be generated ahead … every tile must exist already"*): the page cuts nothing and measures nothing — it reads
 * the tiles it needs, places their vertices on the relief and hands them to the GPU. Measured that evening on the
 * built site: of a change to a map not prepared, the cut was about a third and nine tenths were computations the
 * build can make once (`files/plans/atlas/tiles.md`).
 *
 * **Kept only when its key is the year's own** (`overlapsKey`: the polities' outlines and their registry — what the
 * fills are cut from): a year retouched since the build is cut on the page as before, and the reader is told the
 * generated map is not up to date (the dev, 2026-12-05).
 *
 * **Each tile's block is opaque here** — the build compresses it, the page inflates it, `tileFillBlock` reads it — so
 * a tile can be fetched and inflated alone.
 *
 * Layout, little-endian: `EHAF`, the version (a byte), the count of levels (a byte), two bytes of nought; the grid's
 * cells across and down, the cells along a tile's side, the count of tiles, the count of regions and the key's length
 * (six `uint32`); the key, in ASCII; a byte a region, `1` for a banded one; noughts up to a multiple of four; then
 * each tile's offset from the start of the file and its length (two `uint32`), a tile holding nothing filed with a
 * length of nought; then the tiles' blocks.
 */

import { tileCells as cellsOfTile, tileCount, tileGrid } from '../geo/tileGrid'

import { encodeTileFills } from './tileFillBlock'

import type { FillGrid } from './fillTriangles'
import type { TileFillShape } from './tileFillBlock'
import type { YearFillTiles } from './vassalBands'

/** The file's name, in a year's folder. */
export const BAKED_TILE_FILLS_FILE = 'fills.tiles.bin'

/** The format's version: a file of another one is refused. */
export const BAKED_TILE_FILLS_VERSION = 1

/** The four bytes that open the file. */
const MAGIC = [0x45, 0x48, 0x41, 0x46] as const

/** The header's size before the key, in bytes. */
const HEADER_BYTES = 32

/** Each tile's entry: its block's offset and its length. */
const TILE_BYTES = 8

/** What a year's file is written for: its grid, its tiles, its regions and the year's key. */
export interface TileFillsYear {
  /** The grid the fills were cut on. */
  readonly grid: FillGrid
  /** Cells along a tile's side. */
  readonly tileCells: number
  /** The key of the year the fills were cut from (`overlapsKey`). */
  readonly key: string
  /** Whether each region wears a band, in the regions' order. */
  readonly banded: readonly boolean[]
  /** How many display levels a banded fill is measured on. */
  readonly levels: number
}

/** A year's fills as the build filed them, tile by tile. */
export interface BakedTileFills extends TileFillsYear {
  /**
   * A tile's block, as the build wrote it — compressed when the build compresses.
   * @param tile - the tile's index in its grid
   * @returns the block's bytes, a view on the file; `null` for a tile the build found empty
   * @throws RangeError when the index names no tile of the file
   */
  readonly block: (tile: number) => Uint8Array | null
  /**
   * What a tile's block is read with (`decodeTileFills`).
   * @param tile - the tile's index in its grid
   * @returns the grid, the tile's cells, who is banded and on how many levels
   * @throws RangeError when the index names no tile of the grid
   */
  readonly shape: (tile: number) => TileFillShape
}

/**
 * Where a year's fills filed by tile live under a folder of years — the one path the build writes and the page reads.
 * @param yearsBase - the folder of the years, e.g. `/years` for the page, `years` for the build's output
 * @param year - the year
 * @returns the file's path
 */
export function bakedTileFillsPath(yearsBase: string, year: number): string {
  return `${yearsBase.replace(/\/$/, '')}/${String(year)}/${BAKED_TILE_FILLS_FILE}`
}

/**
 * Where the tiles' table starts: after the header, the key and the regions' bytes, on a multiple of four.
 * @param keyLength - the key's length
 * @param regions - the count of regions
 * @returns the table's offset
 */
function tableStart(keyLength: number, regions: number): number {
  return Math.ceil((HEADER_BYTES + keyLength + regions) / 4) * 4
}

/**
 * File a year's fills by tile.
 * @param blocks - each tile's block, in the tiles' order; `null` for a tile holding nothing
 * @param year - what the file is written for
 * @returns the file's bytes
 * @throws RangeError when the tile size counts nothing (`tileGrid`), the blocks are not one a tile of that grid, or the
 *   key is empty or not ASCII
 */
export function encodeBakedTileFills(
  blocks: readonly (Uint8Array | null)[],
  year: TileFillsYear
): Uint8Array {
  const { grid, tileCells, key, banded, levels } = year
  const count = tileCount(tileGrid(grid, tileCells))
  if (blocks.length !== count)
    throw new RangeError(
      `baked tile fills: ${String(blocks.length)} blocks for ${String(count)} tiles of ${String(tileCells)} cells`
    )
  const letters = Array.from({ length: key.length }, (_, index) => key.charCodeAt(index))
  if (letters.length === 0 || letters.some((code) => code > 0x7f))
    throw new RangeError(`baked tile fills: the key « ${key} » is empty or not ASCII`)
  const table = tableStart(key.length, banded.length)
  const start = table + TILE_BYTES * count
  const bytes = new Uint8Array(blocks.reduce((sum, block) => sum + (block?.byteLength ?? 0), start))
  const view = new DataView(bytes.buffer)
  bytes.set(MAGIC, 0)
  view.setUint8(4, BAKED_TILE_FILLS_VERSION)
  view.setUint8(5, levels)
  ;[grid.segX, grid.segY, tileCells, count, banded.length, key.length].forEach((value, index) => {
    view.setUint32(8 + 4 * index, value, true)
  })
  bytes.set(letters, HEADER_BYTES)
  bytes.set(
    banded.map((is) => (is ? 1 : 0)),
    HEADER_BYTES + key.length
  )
  let at = start
  blocks.forEach((block, tile) => {
    const entry = table + TILE_BYTES * tile
    view.setUint32(entry, block === null ? 0 : at, true)
    view.setUint32(entry + 4, block?.byteLength ?? 0, true)
    if (block === null) return
    bytes.set(block, at)
    at += block.byteLength
  })
  return bytes
}

/** What the build hands to file a year: its tiles' cut, its key, who is banded, and how a block is compressed. */
export interface TileFillsBake {
  /** The year, prepared with its band (`prepareYearFills`), so each tile's fills come measured. */
  readonly year: Pick<YearFillTiles, 'cutTile' | 'grid' | 'measured'>
  /** Cells along a tile's side. */
  readonly tileCells: number
  /** The key of the year the fills are cut from (`overlapsKey`). */
  readonly key: string
  /** Whether each region wears a band, in the regions' order. */
  readonly banded: readonly boolean[]
  /**
   * Compresses a block — the build's gzip; core holds no compression.
   * @param block - a tile's block
   * @returns the bytes filed for it
   */
  readonly pack: (block: Uint8Array) => Uint8Array
}

/**
 * Cut a year tile by tile and file its fills ready to lay — what the build runs.
 * @param bake - the year, its tiles, its key, who is banded and the compression
 * @returns the file's bytes
 * @throws Error when the year was prepared without a band — its banded fills would hold no distance; RangeError when
 *   the tile size counts nothing; and what `encodeTileFills` throws — a broken cut or measure, never filed
 */
export function bakeYearTileFills(bake: TileFillsBake): Uint8Array {
  const { year, tileCells, key, banded } = bake
  if (!year.measured)
    throw new Error('baked tile fills: the year was prepared without a band, it holds no distance')
  const tiles = tileGrid(year.grid, tileCells)
  // Every tile's fills, cut once; the levels are read from the first measured fill met — the same in every tile.
  const cuts = Array.from({ length: tileCount(tiles) }, (_, tile) =>
    year.cutTile(cellsOfTile(tiles, tile))
  )
  const levels = cuts.flat().find((fill) => fill.levelKm !== undefined)?.levelKm?.length ?? 0
  const blocks = cuts.map((fills, tile) => {
    const block = encodeTileFills(fills, {
      grid: year.grid,
      cells: cellsOfTile(tiles, tile),
      banded,
      levels,
    })
    return block === null ? null : bake.pack(block)
  })
  return encodeBakedTileFills(blocks, { grid: year.grid, tileCells, key, banded, levels })
}

/**
 * Read the header of a year's fills filed by tile.
 * @param view - the file
 * @param refuse - makes the error that names the file
 * @returns what the file is written for, and its count of tiles
 * @throws when the bytes do not open as such a file of this version
 */
function readHeader(
  view: DataView,
  refuse: (why: string) => Error
): TileFillsYear & { count: number } {
  if (view.byteLength < HEADER_BYTES) throw refuse(`${String(view.byteLength)} bytes`)
  if (MAGIC.some((byte, index) => view.getUint8(index) !== byte))
    throw refuse('not its opening bytes')
  if (view.getUint8(4) !== BAKED_TILE_FILLS_VERSION)
    throw refuse(
      `version ${String(view.getUint8(4))}, ${String(BAKED_TILE_FILLS_VERSION)} expected`
    )
  const word = (index: number): number => view.getUint32(8 + 4 * index, true)
  const count = word(3)
  const regions = word(4)
  const keyLength = word(5)
  if (view.byteLength < tableStart(keyLength, regions) + TILE_BYTES * count)
    throw refuse(`${String(view.byteLength)} bytes for ${String(count)} tiles`)
  const bytes = new Uint8Array(view.buffer, view.byteOffset + HEADER_BYTES, keyLength + regions)
  return {
    grid: { segX: word(0), segY: word(1) },
    tileCells: word(2),
    count,
    levels: view.getUint8(5),
    key: String.fromCharCode(...bytes.subarray(0, keyLength)),
    banded: Array.from(bytes.subarray(keyLength), (byte) => byte === 1),
  }
}

/**
 * Read a year's fills filed by tile. The header and every tile's place are checked at once; a block is handed as it
 * was filed, to be inflated and read by who asks for it.
 * @param buffer - the file's bytes
 * @param where - the file, for the message
 * @returns what the file is written for, and each tile's block
 * @throws when the bytes are not a year's fills filed by tile, of this version, whole — never used half-read
 */
export function readBakedTileFills(buffer: ArrayBuffer, where: string): BakedTileFills {
  const refuse = (why: string): Error =>
    new Error(`${where} is not a year's fills filed by tile: ${why}`)
  const view = new DataView(buffer)
  const { count, ...year } = readHeader(view, refuse)
  // The grid and the tile size must count the very tiles the file holds: a file of another tiling is refused here.
  let tiles: ReturnType<typeof tileGrid>
  try {
    tiles = tileGrid(year.grid, year.tileCells)
  } catch {
    throw refuse(
      `a grid of ${String(year.grid.segX)} × ${String(year.grid.segY)} in tiles of ${String(year.tileCells)} cells`
    )
  }
  if (tileCount(tiles) !== count)
    throw refuse(`${String(count)} tiles filed, ${String(tileCount(tiles))} in its grid`)
  const table = tableStart(year.key.length, year.banded.length)
  const start = table + TILE_BYTES * count
  const places = Array.from({ length: count }, (_, tile) => {
    const offset = view.getUint32(table + TILE_BYTES * tile, true)
    const length = view.getUint32(table + TILE_BYTES * tile + 4, true)
    if (length > 0 && (offset < start || offset + length > buffer.byteLength))
      throw refuse(`tile ${String(tile)} filed past the end of the file`)
    return { offset, length }
  })
  return {
    ...year,
    block(tile: number): Uint8Array | null {
      const place = places[tile]
      if (place === undefined)
        throw new RangeError(`${where}: tile ${String(tile)} is not one of ${String(count)}`)
      return place.length === 0 ? null : new Uint8Array(buffer, place.offset, place.length)
    },
    shape: (tile: number) => ({
      grid: year.grid,
      cells: cellsOfTile(tiles, tile),
      banded: year.banded,
      levels: year.levels,
    }),
  }
}
