/**
 * A year's fills cut for some of its tiles only (ATLAS-638, `files/plans/atlas/tiles.md`): the tiles the reader looks at
 * first, the others after — so a date shows where it is looked at before the rest of the map is cut.
 *
 * **One fill per region, as the whole cut gives**, holding the region's triangles of the tiles asked and nothing else:
 * what lays a whole year (`fillBuffers`) lays these unchanged. A vertex standing on a tile line is kept once per tile
 * it stands in — each tile's cut shares its own vertices, never a neighbour's.
 *
 * **The build's distances, tile by tile** (`bakedTileBands`): a tile handed its block is laid from it, a polity whose
 * cut differs from the build's by a rounding measured here for that tile alone; a tile handed none is measured whole.
 */

import { tileCells } from '../geo/tileGrid'

import { prepareYearFills } from './vassalBands'

import type { BakedBands } from './bakedBands'
import type { FillGrid } from './fillTriangles'
import type { IndexedFill } from './indexFill'
import type { FillBand, FillRegion } from './vassalBands'
import type { TileGrid } from '../geo/tileGrid'

/** Which tiles of a year are cut, and what the build measured for them. */
export interface TilesAsked {
  /** The tile grid, over the grid the fills are cut on. */
  readonly grid: TileGrid
  /** The tiles to cut, by their index in the grid — each once. */
  readonly tiles: readonly number[]
  /**
   * Each asked tile's distances as the build measured them, in the order of `tiles`; `null` for a tile the build filed
   * as holding nothing. Absent where nothing is baked — every banded polity is then measured here.
   */
  readonly baked?: readonly (BakedBands | null)[]
}

/** A year's fills for the tiles asked, and what was measured here though the build had measured it. */
export interface TilesCut {
  /** One fill per region, in the regions' order, holding its triangles of the tiles asked. */
  readonly fills: IndexedFill[]
  /** How many fills were measured here though their tile came with the build's distances — a rounding of the cut. */
  readonly measuredDespiteBuild: number
}

/**
 * How many levels a region's fills are measured on, the same in every tile.
 * @param parts - the region's fill in each tile
 * @returns the count of levels, or `null` for a region that wears no band
 * @throws when some parts are measured and others not, or on other levels — a tile cut with another band, a defect
 */
function levelsOf(parts: readonly IndexedFill[]): number | null {
  const depth = parts[0]?.levelKm?.length ?? null
  for (const part of parts) {
    const own = part.levelKm?.length ?? null
    if (own !== depth)
      throw new Error(
        `fill tiles: a region is measured on ${String(own ?? 0)} levels in one tile and ${String(depth ?? 0)} in another`
      )
  }
  return depth
}

/**
 * One region's fills over several tiles made one: the vertices one after the other, the triangles shifted to match.
 * @param parts - the region's fill in each tile, in turn
 * @returns the one fill; measured when its parts are
 * @throws what {@link levelsOf} throws
 */
export function joinFills(parts: readonly IndexedFill[]): IndexedFill {
  const depth = levelsOf(parts)
  const floats = parts.reduce((sum, part) => sum + part.vertices.length, 0)
  const vertices = new Float32Array(floats)
  const indices = new Uint32Array(parts.reduce((sum, part) => sum + part.indices.length, 0))
  const levelKm = Array.from({ length: depth ?? 0 }, () => new Float32Array(floats / 2))
  let vertex = 0
  let corner = 0
  for (const part of parts) {
    vertices.set(part.vertices, 2 * vertex)
    for (const index of part.indices) indices[corner++] = vertex + index
    // Each level's distances at the part's place: the levels were counted alike above.
    levelKm.forEach((level, at) => {
      level.set(part.levelKm?.[at] ?? [], vertex)
    })
    vertex += part.vertices.length / 2
  }
  return depth === null ? { vertices, indices } : { vertices, indices, levelKm }
}

/**
 * Cut a year's fills for some of its tiles.
 * @param regions - the polities' outlines, in the order the fills are laid, each saying whether it wears the band
 * @param grid - the relief's subdivision
 * @param band - the frame and the reach the bands are measured with; `null` measures none
 * @param asked - the tiles to cut, and the build's distances for them
 * @returns one fill per region for those tiles, and how many were measured despite the build
 * @throws RangeError when no tile is asked — a year's fills for no tile is not an answer, the caller asks nothing
 *   instead — when a tile is asked twice, or when a tile asked is not one of the grid's; Error when the build's distances are not one block per
 *   tile asked; and what `applyBakedBands` throws — distances written for another grid or another count of polities,
 *   a defect
 */
export function cutFillTiles(
  regions: readonly FillRegion[],
  grid: FillGrid,
  band: FillBand | null,
  asked: TilesAsked
): TilesCut {
  const { tiles, baked } = asked
  if (tiles.length === 0) throw new RangeError('fill tiles: no tile asked')
  // A tile asked twice would be cut twice and its triangles laid twice, with nothing said.
  if (new Set(tiles).size !== tiles.length)
    throw new RangeError(`fill tiles: a tile is asked twice among ${tiles.join(', ')}`)
  if (baked !== undefined && baked.length !== tiles.length)
    throw new Error(
      `fill tiles: ${String(baked.length)} blocks of the build's distances for ${String(tiles.length)} tiles asked`
    )
  const year = prepareYearFills(regions, grid, band)
  // Each tile's fills, one per region; then each region's fills across the tiles made one.
  const perTile = tiles.map((tile, at) =>
    year.cutTile(tileCells(asked.grid, tile), baked?.[at] ?? null)
  )
  return {
    fills: joinTileFills(perTile, regions.length),
    measuredDespiteBuild: year.measuredDespiteBuild(),
  }
}

/**
 * Several tiles' fills made one fill per region: what lays a whole year lays them unchanged.
 * @param perTile - each tile's fills, one per region — an empty one where the region holds nothing
 * @param regions - the count of regions
 * @returns one fill per region, in the regions' order
 * @throws when a tile holds no fill for a region, or what {@link joinFills} throws
 */
export function joinTileFills(
  perTile: readonly (readonly IndexedFill[])[],
  regions: number
): IndexedFill[] {
  return Array.from({ length: regions }, (_, region) =>
    joinFills(
      perTile.map((tile) => {
        const fill = tile[region]
        if (fill === undefined) throw new Error(`fill tiles: region ${String(region)} was not cut`)
        return fill
      })
    )
  )
}
