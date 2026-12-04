/**
 * The tiles of a map: square blocks of the relief's cells (ATLAS-635, `files/plans/atlas/tiles.md`), so a year is cut,
 * laid and kept by tile instead of whole.
 *
 * **A tile's border is a line of the relief's grid.** The fills are already cut on every cell line and the border
 * lines split at them (`pipeline/fillTriangles`, `pipeline/gridDrape`), so what lies either side of a tile border
 * shares that line: no seam by construction. A tile on the east or south edge of the map is narrower when the
 * grid is not a multiple of the tile's size.
 *
 * Works in **cell units**, the fill cut's own (`x = u · segX`, `y = v · segY`, the grid lines on the integers); a
 * tile is named by its index, row by row from the north-west.
 */

/** The relief's subdivision, as the fill cut reads it — declared here, `geo/` importing nothing. */
export interface CellGrid {
  /** Cells along X (west→east). */
  readonly segX: number
  /** Cells along Y (north→south). */
  readonly segY: number
}

/** A grid of tiles over the relief's cells. */
export interface TileGrid extends CellGrid {
  /** Cells along a tile's side. */
  readonly size: number
  /** Tiles along X. */
  readonly cols: number
  /** Tiles along Y. */
  readonly rows: number
}

/** A block of cells: from `x0, y0` included to `x1, y1` excluded. */
export interface CellRange {
  /** The first column. */
  readonly x0: number
  /** The first row. */
  readonly y0: number
  /** The column after the last. */
  readonly x1: number
  /** The row after the last. */
  readonly y1: number
}

/** A box in cell units, its corners anywhere — a camera's footprint may run past the map. */
export interface CellBox {
  /** The west side. */
  readonly west: number
  /** The north side. */
  readonly north: number
  /** The east side. */
  readonly east: number
  /** The south side. */
  readonly south: number
}

/**
 * Whether a number is a whole number above zero.
 * @param value - the number
 * @returns `true` when it counts something
 */
function isCount(value: number): boolean {
  return Number.isInteger(value) && value > 0
}

/**
 * Lay tiles over the relief's cells.
 * @param grid - the relief's subdivision
 * @param size - cells along a tile's side
 * @returns the tile grid
 * @throws RangeError when the subdivision or the size is not a whole number above zero — a defect of the caller
 */
export function tileGrid(grid: CellGrid, size: number): TileGrid {
  if (!isCount(grid.segX) || !isCount(grid.segY) || !isCount(size))
    throw new RangeError(
      `[tileGrid] a grid of ${String(grid.segX)} × ${String(grid.segY)} cells in tiles of ${String(size)}: each must be a whole number above zero`
    )
  return {
    segX: grid.segX,
    segY: grid.segY,
    size,
    cols: Math.ceil(grid.segX / size),
    rows: Math.ceil(grid.segY / size),
  }
}

/**
 * How many tiles a grid holds.
 * @param tiles - the tile grid
 * @returns the count
 */
export function tileCount(tiles: TileGrid): number {
  return tiles.cols * tiles.rows
}

/**
 * The tile a cell belongs to.
 * @param tiles - the tile grid
 * @param ix - the cell's column
 * @param iy - the cell's row
 * @returns the tile's index
 * @throws RangeError when the cell is not one of the grid's
 */
export function tileOfCell(tiles: TileGrid, ix: number, iy: number): number {
  const inGrid =
    Number.isInteger(ix) &&
    Number.isInteger(iy) &&
    ix >= 0 &&
    iy >= 0 &&
    ix < tiles.segX &&
    iy < tiles.segY
  if (!inGrid)
    throw new RangeError(
      `[tileGrid] cell (${String(ix)}, ${String(iy)}) is not in a grid of ${String(tiles.segX)} × ${String(tiles.segY)}`
    )
  return Math.floor(iy / tiles.size) * tiles.cols + Math.floor(ix / tiles.size)
}

/**
 * The cells a tile holds.
 * @param tiles - the tile grid
 * @param tile - the tile's index
 * @returns its block of cells, cut at the map's east and south edges
 * @throws RangeError when the index names no tile
 */
export function tileCells(tiles: TileGrid, tile: number): CellRange {
  if (!Number.isInteger(tile) || tile < 0 || tile >= tileCount(tiles))
    throw new RangeError(
      `[tileGrid] tile ${String(tile)} is not one of ${String(tileCount(tiles))}`
    )
  const x0 = (tile % tiles.cols) * tiles.size
  const y0 = Math.floor(tile / tiles.cols) * tiles.size
  return {
    x0,
    y0,
    x1: Math.min(tiles.segX, x0 + tiles.size),
    y1: Math.min(tiles.segY, y0 + tiles.size),
  }
}

/**
 * The tiles a box touches — the tiles in frame, given the camera's footprint.
 *
 * The part of the box outside the map touches no tile: a box wholly outside gives none, which is the answer and not
 * a value standing in for one. A box that only meets a tile along its border line does not touch it.
 * @param tiles - the tile grid
 * @param box - the box, in cell units
 * @returns the tiles' indices, row by row
 */
export function tilesInBox(tiles: TileGrid, box: CellBox): number[] {
  const west = Math.max(0, Math.min(box.west, box.east))
  const east = Math.min(tiles.segX, Math.max(box.west, box.east))
  const north = Math.max(0, Math.min(box.north, box.south))
  const south = Math.min(tiles.segY, Math.max(box.north, box.south))
  if (!(west < east) || !(north < south)) return []
  const firstCol = Math.floor(west / tiles.size)
  const lastCol = Math.ceil(east / tiles.size) - 1
  const firstRow = Math.floor(north / tiles.size)
  const lastRow = Math.ceil(south / tiles.size) - 1
  const found: number[] = []
  for (let row = firstRow; row <= lastRow; row++)
    for (let col = firstCol; col <= lastCol; col++) found.push(row * tiles.cols + col)
  return found
}
