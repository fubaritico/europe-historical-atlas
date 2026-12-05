/**
 * **The bands' distances computed at the build, filed by tile** (ATLAS-638): what lets a tile of a year be laid without
 * measuring anything — and so a date be shown where the reader looks before the rest of the map is cut.
 *
 * `bakedBands` files a year's distances in the order of the whole year's cut, so a tile cannot read its own. Here the
 * build cuts the year tile by tile (`vassalBands.prepareYearFills`) and files **one block a tile, each a `bakedBands`
 * file of that tile's fills** — the same bytes, the same check polity by polity, the same reader. A vertex on a tile
 * line is filed once in each tile it stands in.
 *
 * **Measured, never guessed, where a tile's cut does not match the build's** — the rounding of the projection
 * (`bakedBands`, CORE-412): the polity is measured on the page for that tile alone, as it is for the whole year.
 *
 * Layout, little-endian: `EHAT`, the version (a byte), three bytes of nought, the grid's cells across and down, the
 * cells along a tile's side and the count of tiles (four `uint32`); then each tile's offset from the start of the file
 * and its length (two `uint32`), a tile holding nothing filed with a length of nought; then the tiles' blocks.
 */

import { tileCells as cellsOfTile, tileCount, tileGrid } from '../geo/tileGrid'

import { encodeBakedBands, readBakedBands } from './bakedBands'

import type { BakedBands } from './bakedBands'
import type { FillGrid } from './fillTriangles'
import type { YearFillTiles } from './vassalBands'

/** The file's name, in a year's folder. */
export const BAKED_TILE_BANDS_FILE = 'bands.tiles.bin'

/** The format's version: a file of another one is refused. */
export const BAKED_TILE_BANDS_VERSION = 1

/** The four bytes that open the file. */
const MAGIC = [0x45, 0x48, 0x41, 0x54] as const

/** The header's size, in bytes. */
const HEADER_BYTES = 24

/** Each tile's entry: its block's offset and its length. */
const TILE_BYTES = 8

/** A year's distances as the build filed them, tile by tile. */
export interface BakedTileBands {
  /** The grid the fills were cut on. */
  readonly grid: FillGrid
  /** Cells along a tile's side: the tiles are that grid's (`geo/tileGrid`). */
  readonly tileCells: number
  /**
   * A tile's distances.
   * @param tile - the tile's index in its grid
   * @returns its distances, read when first asked; `null` for a tile the build found empty
   * @throws RangeError when the index names no tile of the file; and what `readBakedBands` throws on a block that is not
   *   a tile's distances
   */
  readonly tile: (tile: number) => BakedBands | null
}

/**
 * Where a year's distances filed by tile live under a folder of years — the one path the build writes and the page
 * reads.
 * @param yearsBase - the folder of the years, e.g. `/years` for the page, `years` for the build's output
 * @param year - the year
 * @returns the file's path
 */
export function bakedTileBandsPath(yearsBase: string, year: number): string {
  return `${yearsBase.replace(/\/$/, '')}/${String(year)}/${BAKED_TILE_BANDS_FILE}`
}

/**
 * File a year's distances by tile.
 * @param blocks - each tile's distances as `encodeBakedBands` wrote them, in the tiles' order; `null` for a tile
 *   holding nothing
 * @param grid - the grid the fills were cut on
 * @param tileCells - cells along a tile's side
 * @returns the file's bytes
 * @throws RangeError when the tile size counts nothing (`tileGrid`), or the blocks are not one a tile of that grid
 */
export function encodeBakedTileBands(
  blocks: readonly (Uint8Array | null)[],
  grid: FillGrid,
  tileCells: number
): Uint8Array {
  const count = tileCount(tileGrid(grid, tileCells))
  if (blocks.length !== count)
    throw new RangeError(
      `baked tile bands: ${String(blocks.length)} blocks for ${String(count)} tiles of ${String(tileCells)} cells`
    )
  const start = HEADER_BYTES + TILE_BYTES * count
  const total = blocks.reduce((sum, block) => sum + (block?.byteLength ?? 0), start)
  const bytes = new Uint8Array(total)
  const view = new DataView(bytes.buffer)
  bytes.set(MAGIC, 0)
  view.setUint8(4, BAKED_TILE_BANDS_VERSION)
  view.setUint32(8, grid.segX, true)
  view.setUint32(12, grid.segY, true)
  view.setUint32(16, tileCells, true)
  view.setUint32(20, count, true)
  let at = start
  blocks.forEach((block, tile) => {
    const entry = HEADER_BYTES + TILE_BYTES * tile
    view.setUint32(entry, block === null ? 0 : at, true)
    view.setUint32(entry + 4, block?.byteLength ?? 0, true)
    if (block === null) return
    bytes.set(block, at)
    at += block.byteLength
  })
  return bytes
}

/**
 * Measure a year's distances tile by tile and file them — what the build runs.
 * @param year - the year, prepared with its band (`prepareYearFills`), so each tile's fills come measured; the file is
 *   written for its grid
 * @param tileCells - cells along a tile's side
 * @returns the file's bytes
 * @throws Error when the year was prepared without a band — a file of no distance would be read as a year whose every
 *   cut differs, and measured whole on the page with nothing said; RangeError when the tile size counts nothing; and
 *   what `encodeBakedBands` throws — a distance that is not a number, never written as a plausible one
 */
export function bakeYearTileBands(
  year: Pick<YearFillTiles, 'cutTile' | 'grid' | 'measured'>,
  tileCells: number
): Uint8Array {
  if (!year.measured)
    throw new Error('baked tile bands: the year was prepared without a band, it holds no distance')
  const { grid } = year
  const tiles = tileGrid(grid, tileCells)
  const blocks = Array.from({ length: tileCount(tiles) }, (_, tile) => {
    const fills = year.cutTile(cellsOfTile(tiles, tile))
    // A tile no polity reaches is filed as nothing: the sea, and the lands off the map.
    return fills.some((fill) => fill.indices.length > 0) ? encodeBakedBands(fills, grid) : null
  })
  return encodeBakedTileBands(blocks, grid, tileCells)
}

/**
 * Read the header of a year's distances filed by tile.
 * @param view - the file
 * @param refuse - makes the error that names the file
 * @returns the grid, the tile size and the count of tiles
 * @throws when the bytes do not open as such a file of this version
 */
function readHeader(
  view: DataView,
  refuse: (why: string) => Error
): { grid: FillGrid; tileCells: number; count: number } {
  if (view.byteLength < HEADER_BYTES) throw refuse(`${String(view.byteLength)} bytes`)
  if (MAGIC.some((byte, index) => view.getUint8(index) !== byte))
    throw refuse('not its opening bytes')
  if (view.getUint8(4) !== BAKED_TILE_BANDS_VERSION)
    throw refuse(
      `version ${String(view.getUint8(4))}, ${String(BAKED_TILE_BANDS_VERSION)} expected`
    )
  return {
    grid: { segX: view.getUint32(8, true), segY: view.getUint32(12, true) },
    tileCells: view.getUint32(16, true),
    count: view.getUint32(20, true),
  }
}

/**
 * Read a year's distances filed by tile. The header and every tile's place are checked at once; a tile's block is read
 * when it is first asked, and kept.
 * @param buffer - the file's bytes
 * @param where - the file, for the message
 * @returns the grid, the tile size and each tile's distances
 * @throws when the bytes are not a year's distances filed by tile, of this version, whole — never used half-read
 */
export function readBakedTileBands(buffer: ArrayBuffer, where: string): BakedTileBands {
  const refuse = (why: string): Error =>
    new Error(`${where} is not a year's distances filed by tile: ${why}`)
  const view = new DataView(buffer)
  const { grid, tileCells, count } = readHeader(view, refuse)
  // The grid and the tile size must count the very tiles the file holds: a file of another tiling is refused here.
  let expected: number
  try {
    expected = tileCount(tileGrid(grid, tileCells))
  } catch {
    throw refuse(
      `a grid of ${String(grid.segX)} × ${String(grid.segY)} in tiles of ${String(tileCells)} cells`
    )
  }
  if (expected !== count)
    throw refuse(`${String(count)} tiles filed, ${String(expected)} in its grid`)
  const start = HEADER_BYTES + TILE_BYTES * count
  if (buffer.byteLength < start)
    throw refuse(`${String(buffer.byteLength)} bytes for ${String(count)} tiles`)
  const places = Array.from({ length: count }, (_, tile) => {
    const offset = view.getUint32(HEADER_BYTES + TILE_BYTES * tile, true)
    const length = view.getUint32(HEADER_BYTES + TILE_BYTES * tile + 4, true)
    if (length > 0 && (offset < start || offset + length > buffer.byteLength))
      throw refuse(`tile ${String(tile)} filed past the end of the file`)
    return { offset, length }
  })
  const read = new Map<number, BakedBands | null>()
  return {
    grid,
    tileCells,
    tile(tile: number): BakedBands | null {
      const place = places[tile]
      if (place === undefined)
        throw new RangeError(`${where}: tile ${String(tile)} is not one of ${String(count)}`)
      if (place.length === 0) return null
      const known = read.get(tile)
      if (known !== undefined) return known
      // A copy of the tile's bytes: `readBakedBands` lays its views on a buffer of its own.
      const block = readBakedBands(
        buffer.slice(place.offset, place.offset + place.length),
        `${where}, tile ${String(tile)}`
      )
      read.set(tile, block)
      return block
    },
  }
}
