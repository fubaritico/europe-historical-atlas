/**
 * A year's fills sorted by tile (ATLAS-638, `files/plans/atlas/tiles.md`): the triangles of each tile made one run of
 * the index buffer, with the ball that holds them — so the page draws a tile as a range of the one geometry the worker
 * laid, and the renderer leaves out the tiles the camera does not see.
 *
 * **Nothing is copied and no vertex is added**: the vertices stay where the cut put them, shared across tiles; only the
 * order of the triangles changes. A triangle lies in one cell of the relief (`fillTriangles`), so it belongs to one
 * tile, named by its centroid.
 */

import { tileCount, tileOfCell, tilesInBox } from '../geo/tileGrid'

import type { TileGrid } from '../geo/tileGrid'

/**
 * Cells of the relief along the side of a fills' tile (ATLAS-638) — about 970 km at the DEM's 7.6 km a cell: some fifty
 * tiles hold something on a map of Europe, so from afar the fills cost some fifty draws where they cost one. A first
 * value, to tune by measure (`files/plans/atlas/tiles.md`). **One value for the build and the page**: the build files
 * the bands' distances by these tiles (`bakedTileBands`), the page cuts and lays the same ones.
 */
export const FILL_TILE_CELLS = 128

/** One tile's triangles in a fills' index buffer, and where they stand. */
export interface FillTileRange {
  /** The tile's index in its grid. */
  readonly tile: number
  /** The first index of its run. */
  readonly start: number
  /** How many indices its run holds — three a triangle. */
  readonly count: number
  /** The ball holding its triangles, in the fills' own space: its centre's `x, y, z`, then its radius. */
  readonly sphere: readonly [number, number, number, number]
}

/** The plane the fills lie on, as their positions are written. */
export interface FillPlane {
  /** World-space width of the map plane on X. */
  readonly worldWidth: number
  /** World-space depth of the map plane on Z. */
  readonly worldDepth: number
}

/** A rectangle of the ground, in the fills' own space — a camera's footprint. */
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

/**
 * The tiles a rectangle of the ground touches — those in frame, given the camera's footprint (ATLAS-638). The same
 * reading of the plane as the fills' triangles (`tilesOfTriangles`): a point of the plane stands in the same cell
 * here and there, so a tile said in frame is the tile its triangles are sorted into.
 * @param rect - the rectangle, in world space; the part of it off the map touches no tile
 * @param plane - the plane the fills lie on
 * @param tiles - the tile grid
 * @returns the tiles' indices, row by row; none for a rectangle wholly off the map
 */
export function tilesOnGround(rect: GroundRect, plane: FillPlane, tiles: TileGrid): number[] {
  const column = (x: number): number => (x / plane.worldWidth + 0.5) * tiles.segX
  const row = (z: number): number => (z / plane.worldDepth + 0.5) * tiles.segY
  return tilesInBox(tiles, {
    west: column(rect.minX),
    east: column(rect.maxX),
    north: row(rect.minZ),
    south: row(rect.maxZ),
  })
}

/** A tile's box while its triangles are read: the least and the greatest of each axis. */
type Box = [number, number, number, number, number, number]

/**
 * The tile each triangle belongs to, by the cell under its centroid.
 * @param positions - three floats a vertex, in world space
 * @param indices - three indices a triangle
 * @param plane - the plane the positions were written on
 * @param tiles - the tile grid
 * @returns one tile index a triangle
 * @throws RangeError (from `tileOfCell`) when a triangle's centroid lies off the map, or is not a number — the cut lays
 *   every triangle inside a cell, so a defect upstream, said before a tile is drawn with another's triangles
 */
function tilesOfTriangles(
  positions: Float32Array,
  indices: Uint32Array,
  plane: FillPlane,
  tiles: TileGrid
): Uint32Array {
  const triangles = Math.floor(indices.length / 3)
  const owner = new Uint32Array(triangles)
  for (let t = 0; t < triangles; t++) {
    let x = 0
    let z = 0
    for (let corner = 0; corner < 3; corner++) {
      // Indices the loop keeps in range (`noUncheckedIndexedAccess`); a vertex the buffer lacks gives a `NaN` centroid,
      // which `tileOfCell` refuses.
      const vertex = 3 * (indices[3 * t + corner] ?? Number.NaN)
      x += positions[vertex] ?? Number.NaN
      z += positions[vertex + 2] ?? Number.NaN
    }
    const ix = Math.floor((x / 3 / plane.worldWidth + 0.5) * tiles.segX)
    const iy = Math.floor((z / 3 / plane.worldDepth + 0.5) * tiles.segY)
    owner[t] = tileOfCell(tiles, ix, iy)
  }
  return owner
}

/**
 * Widen a box to hold a vertex.
 * @param box - the box, widened in place
 * @param positions - three floats a vertex
 * @param vertex - the vertex's index
 */
function widen(box: Box, positions: Float32Array, vertex: number): void {
  for (let axis = 0; axis < 3; axis++) {
    const value = positions[3 * vertex + axis] ?? Number.NaN
    if (value < (box[axis] ?? 0)) box[axis] = value
    if (value > (box[axis + 3] ?? 0)) box[axis + 3] = value
  }
}

/**
 * The ball around a box.
 * @param box - the box
 * @returns its centre's `x, y, z` and its radius
 */
function ballOf(box: Box): [number, number, number, number] {
  const [x0, y0, z0, x1, y1, z1] = box
  return [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, Math.hypot(x1 - x0, y1 - y0, z1 - z0) / 2]
}

/**
 * Sort a fills' triangles by tile.
 * @param fills - the fills as laid: their positions and their triangles
 * @param fills.positions - three floats a vertex, in world space
 * @param fills.indices - three indices a triangle
 * @param plane - the plane the positions were written on
 * @param tiles - the tile grid, over the grid the fills were cut on
 * @returns the triangles tile after tile — within a tile in the order they came — and each tile's run and ball; a tile
 *   holding no triangle has no run
 * @throws RangeError when a triangle lies off the map — see {@link tilesOfTriangles}
 */
export function sortFillsByTile(
  fills: { readonly positions: Float32Array; readonly indices: Uint32Array },
  plane: FillPlane,
  tiles: TileGrid
): { indices: Uint32Array; ranges: FillTileRange[] } {
  const { positions, indices } = fills
  const owner = tilesOfTriangles(positions, indices, plane, tiles)
  // 1. Where each tile's run starts: its triangles counted, then summed.
  const starts = new Uint32Array(tileCount(tiles) + 1)
  for (const tile of owner) starts[tile + 1] = (starts[tile + 1] ?? 0) + 1
  for (let tile = 0; tile < tileCount(tiles); tile++)
    starts[tile + 1] = (starts[tile + 1] ?? 0) + (starts[tile] ?? 0)
  // 2. Each triangle written at its tile's next free place, its tile's box widened by its three vertices.
  const sorted = new Uint32Array(owner.length * 3)
  const next = starts.slice(0, tileCount(tiles))
  const boxes = new Map<number, Box>()
  owner.forEach((tile, t) => {
    const at = 3 * (next[tile] ?? 0)
    next[tile] = (next[tile] ?? 0) + 1
    let box = boxes.get(tile)
    if (box === undefined) {
      box = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity]
      boxes.set(tile, box)
    }
    for (let corner = 0; corner < 3; corner++) {
      const vertex = indices[3 * t + corner] ?? 0
      sorted[at + corner] = vertex
      widen(box, positions, vertex)
    }
  })
  // 3. One run a tile that holds something, in the tiles' order.
  const ranges = [...boxes.keys()]
    .sort((a, b) => a - b)
    .map((tile) => ({
      tile,
      start: 3 * (starts[tile] ?? 0),
      count: 3 * ((starts[tile + 1] ?? 0) - (starts[tile] ?? 0)),
      // Every key of `boxes` has its box.
      sphere: ballOf(boxes.get(tile) ?? [0, 0, 0, 0, 0, 0]),
    }))
  return { indices: sorted, ranges }
}
