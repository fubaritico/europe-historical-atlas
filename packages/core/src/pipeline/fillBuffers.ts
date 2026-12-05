/**
 * The fills' geometry: every filled triangle placed on the relief, with its polity's tint at each level of homage — and
 * a vassal's band (ATLAS-398): its depth of homage and each vertex's distance to its outline.
 *
 * In core since ATLAS-396, so the worker builds it: on a change to a map not prepared, laying the countries' vertices on
 * the relief held the page 156–243 ms (the built site, 2026-11-08); built in the worker, the page only wraps the arrays.
 */

import { UNMEASURED_BAND_KM } from '../data/vassalBand'
import { tileCells as cellsOfTile, tileGrid } from '../geo/tileGrid'

import { cutFillTiles, joinTileFills } from './fillTileCut'
import { sortFillsByTile } from './fillTileRanges'
import { planeHeightIn } from './gridDrape'
import { decodeTileFills, emptyTileFills } from './tileFillBlock'
import { cutYearFills } from './vassalBands'

import type { BakedBands } from './bakedBands'
import type { FillTileRange } from './fillTileRanges'
import type { FillGrid } from './fillTriangles'
import type { NodeHeights } from './gridDrape'
import type { IndexedFill } from './indexFill'
import type { FillBand, FillRegion } from './vassalBands'
import type { RgbColor } from '../utils/color'

/** The bytes of one vertex's tint at one level: red, green, blue, and whether it is painted. */
export const TINT_BYTES = 4

/** The relief the fills are laid on. */
export interface FillSurface {
  /** The relief's subdivision — the one the triangles were cut against. */
  grid: FillGrid
  /** The relief's height at every grid node, in world units before the exaggeration. */
  nodes: NodeHeights
  /** World-space width of the map plane on X. */
  worldWidth: number
  /** World-space depth of the map plane on Z. */
  worldDepth: number
}

/** What laying a year's fills on the relief takes, all of it carried by the request — what crosses to the worker. */
export interface FillLayRequest {
  /** The polities' outlines, in the order the fills are laid. */
  readonly regions: readonly FillRegion[]
  /** The relief's subdivision. */
  readonly grid: FillGrid
  /** Each display level's tints, one per polity — the year's settled `tintLevels`. */
  readonly tintLevels: readonly (readonly (RgbColor | null)[])[]
  /** Each polity's band depth, one per region — the year's settled `bandDepths`, `0` for one that wears none. */
  readonly bandDepths: readonly number[]
  /** The frame and the reach a banded region's vertices are measured with; `null` measures none. */
  readonly band: FillBand | null
  /**
   * The distances the build measured (ATLAS-407), laid instead of measuring; absent on the dev server, which measures.
   */
  readonly bakedBands?: BakedBands
  /** The relief's height at every grid node, one number a node, row by row from the north. */
  readonly heights: Float32Array
  /** World-space width of the map plane on X. */
  readonly worldWidth: number
  /** World-space depth of the map plane on Z. */
  readonly worldDepth: number
  /**
   * Cells along a tile's side, when the fills are wanted sorted by tile (ATLAS-638): their triangles then come tile
   * after tile, with each tile's run (`FillArrays.tileRanges`). Absent, the fills come as one run, as before the tiles.
   */
  readonly tileCells?: number
  /**
   * The tiles to lay, when only a part of the year is wanted (ATLAS-638): those the reader looks at first, the others
   * in a second request. By their index in the grid of `tileCells`, which must then be given; each once, and at least
   * one — a caller with no tile to ask sends no request. Absent, the whole year. **Never with `bakedBands`**, the whole
   * year's distances, which no tile can read: the two together are refused.
   */
  readonly tiles?: readonly number[]
  /**
   * Each asked tile's distances as the build measured and filed them (`bakedTileBands`), in the order of `tiles`;
   * `null` for a tile the build found empty. Absent where nothing is baked, and the worker measures. **Only with
   * `tiles`**: given for a whole year, it is refused rather than left unread.
   */
  readonly bakedTiles?: readonly (BakedBands | null)[]
  /**
   * The asked tiles as the build wrote them ready to lay (`bakedTileFills`, ATLAS-638): nothing is cut and nothing is
   * measured, the regions' outlines are not read. **Only with `tiles`, never with `bakedTiles`**: refused otherwise.
   */
  readonly readyTiles?: ReadyTiles
}

/** Some tiles of a year as the build wrote them, inflated, with what they are read with. */
export interface ReadyTiles {
  /** Each asked tile's block, in the order of `tiles`; `null` for a tile the build found empty. */
  readonly blocks: readonly (ArrayBuffer | null)[]
  /** Whether each region wears a band, in the regions' order — the file's own. */
  readonly banded: readonly boolean[]
  /** How many display levels a banded fill is measured on — the file's own. */
  readonly levels: number
}

/**
 * A year's fills read for the tiles a request asks, from the build's blocks.
 * @param request - the request, its ready tiles given
 * @param tiles - the tiles asked
 * @param ready - their blocks
 * @returns one fill per region for those tiles
 * @throws when no tile size is given, no tile is asked or one twice, the build's distances come beside the ready
 *   tiles, the blocks are not one per
 *   tile asked or not one fill per region of the request; and what `decodeTileFills` throws on a block that does not read
 */
function readAskedTiles(
  request: FillLayRequest,
  tiles: readonly number[],
  ready: ReadyTiles
): IndexedFill[] {
  const { grid, tileCells, regions } = request
  if (tileCells === undefined) throw new Error('fill layer: tiles asked with no tile size')
  // The cut's own refusals (`cutFillTiles`): a tile read twice would lay its triangles twice, with nothing said.
  if (tiles.length === 0) throw new RangeError('fill tiles: no tile asked')
  if (new Set(tiles).size !== tiles.length)
    throw new RangeError(`fill tiles: a tile is asked twice among ${tiles.join(', ')}`)
  if (request.bakedTiles !== undefined || request.bakedBands !== undefined)
    throw new Error("fill layer: ready tiles given beside the build's distances, which they hold")
  if (ready.blocks.length !== tiles.length || ready.banded.length !== regions.length)
    throw new Error(
      `fill layer: ${String(ready.blocks.length)} ready blocks of ${String(ready.banded.length)} regions for ${String(tiles.length)} tiles of ${String(regions.length)} regions`
    )
  const askedGrid = tileGrid(grid, tileCells)
  const perTile = tiles.map((tile, at) => {
    const shape = {
      grid,
      cells: cellsOfTile(askedGrid, tile),
      banded: ready.banded,
      levels: ready.levels,
    }
    const block = ready.blocks[at] ?? null
    return block === null
      ? emptyTileFills(shape)
      : decodeTileFills(block, shape, `ready tile ${String(tile)}`)
  })
  return joinTileFills(perTile, regions.length)
}

/**
 * A year's fills cut for the tiles a request asks.
 * @param request - the request, its tiles asked
 * @param tiles - those tiles
 * @returns one fill per region for those tiles
 * @throws when the request names tiles and no tile size, or tiles and the whole year's distances — defects of the
 *   caller; and what `cutFillTiles` throws — no tile, a tile twice, a tile off the grid, blocks that do not match
 */
function cutAskedTiles(request: FillLayRequest, tiles: readonly number[]): IndexedFill[] {
  const { regions, grid, band, tileCells, bakedTiles } = request
  if (tileCells === undefined) throw new Error('fill layer: tiles asked with no tile size')
  if (request.bakedBands !== undefined)
    throw new Error("fill layer: tiles asked with the whole year's distances, which no tile reads")
  const cut = cutFillTiles(regions, grid, band, {
    grid: tileGrid(grid, tileCells),
    tiles,
    ...(bakedTiles === undefined ? {} : { baked: bakedTiles }),
  })
  // Said once a request, never once a tile — the whole cut's own words (`cutYearFills`, CORE-412).
  if (cut.measuredDespiteBuild > 0)
    console.warn(
      `[atlas] bands: ${String(cut.measuredDespiteBuild)} fills of ${String(tiles.length)} tiles measured here — their cut differs from the build's by a rounding`
    )
  return cut.fills
}

/**
 * A request's fills: the whole year cut, some tiles cut, or some tiles read as the build wrote them.
 * @param request - the request
 * @returns one fill per region
 * @throws what the cut or the read throws
 */
function fillsOf(request: FillLayRequest): IndexedFill[] {
  const { regions, grid, band, tiles, readyTiles } = request
  if (tiles === undefined) return cutYearFills(regions, grid, band, request.bakedBands ?? null)
  return readyTiles === undefined
    ? cutAskedTiles(request, tiles)
    : readAskedTiles(request, tiles, readyTiles)
}

/**
 * Lay a year's fills on the relief: each polity cut into triangles on the relief's planes, its vertices shared, placed
 * at the relief's height with its tints, a vassal's vertices with their distance to its outline — the whole of it, in
 * the worker (ATLAS-396, ATLAS-398).
 * @param request - the outlines, the grid, the tints, the band and the relief's heights
 * @returns the fills' arrays, ready to be wrapped in buffers
 * @throws what {@link fillBuffers} throws — tints or band depths the cut does not agree with, a defect; sorted by
 *   tile, what `tileGrid` and `sortFillsByTile` throw — a tile size that counts nothing, a triangle off the map; and,
 *   asked some tiles only, what `cutAskedTiles` throws — no tile, a tile twice or off the grid, no tile size, the
 *   whole year's distances beside them; and when the distances of some tiles come with no tile asked
 */
export function layFills(request: FillLayRequest): FillArrays {
  const { grid, tintLevels, bandDepths, heights, worldWidth, worldDepth } = request
  // A whole year handed the distances of some tiles would lay none of them and say nothing: refused.
  if (
    request.tiles === undefined &&
    (request.bakedTiles !== undefined || request.readyTiles !== undefined)
  )
    throw new Error(
      'fill layer: the distances of some tiles given with no tile asked, or some tiles ready'
    )
  const fills = fillsOf(request)
  // One height a node: the heights are their own buffer, not a mesh's positions.
  const nodes = { array: heights, stride: 1, offset: 0 }
  const arrays = fillBuffers({ fills, tintLevels, bandDepths, grid, nodes, worldWidth, worldDepth })
  if (request.tileCells === undefined) return arrays
  const { indices, ranges } = sortFillsByTile(
    arrays,
    { worldWidth, worldDepth },
    tileGrid(grid, request.tileCells)
  )
  return { ...arrays, indices, tileRanges: ranges }
}

/** What the fills' geometry is built from: the triangles, their tints by level, and the surface. */
export interface FillGeometry extends FillSurface {
  /** Each polity's triangles, their vertices shared — the cut's output (`indexFill`). */
  fills: readonly IndexedFill[]
  /**
   * Each display level's tints, level 0 first, each one per polity in the fills' order. The last level
   * decides what is filled: `null` there leaves the polity unfilled at every level. A year with no homage
   * to reveal — a payload year — has one level.
   */
  tintLevels: readonly (readonly (RgbColor | null)[])[]
  /**
   * Each polity's band depth, in the fills' order (`core/data/vassalBand`): its depth of homage when it wears the
   * vassals' band — its fill then carries its distances (`bandKm`) — `0` for a polity that wears none.
   */
  bandDepths: readonly number[]
}

/** A fills' geometry, ready to be wrapped in buffers. */
export interface FillArrays {
  /** Three floats per vertex, in world space. */
  positions: Float32Array
  /** {@link TINT_BYTES} per vertex for each level of homage, level 0 first: the colour, and whether it is painted. */
  tints: Uint8Array[]
  /** Each vertex's polity band depth, `0` for a sovereign — one byte a vertex. */
  bandDepth: Uint8Array
  /**
   * One array per level of homage, level 0 first: each vertex's signed distance to the outline of the colour it wears
   * there, km (ATLAS-603); `UNMEASURED_BAND_KM` for a polity cut with no band to measure, so it wears its colour whole.
   */
  bandKm: Float32Array[]
  /** Three indices per triangle. */
  indices: Uint32Array
  /**
   * Each tile's run of `indices` and the ball holding its triangles, when the fills were asked sorted by tile
   * (ATLAS-638); absent, the fills are one run.
   */
  tileRanges?: readonly FillTileRange[]
}

/**
 * The positions and per-level tints of every filled polity's vertices, in world space, and its triangles as indices.
 *
 * Two passes: the first counts the vertices and indices of the filled polities, so every buffer is allocated once at
 * its exact size; the second resolves each polity's tints and writes its vertices and its triangles. A vertex is never
 * shared between two polities: each has its own tints.
 * @param options - the fills, their tints by level, their band depths and the surface
 * @returns three floats per vertex, four bytes per vertex for each level — the tint, and whether it is painted (`255`) or
 *   left bare (`0`, CARTO-445) — the band's depth and distance per vertex,
 *   and three indices per triangle
 * @throws when no level is given — a defect, never a year with no tint; and when a banded polity's fill was cut
 *   without its distances, or has no depth — the cut and the settling read one registry
 */
export function fillBuffers(options: FillGeometry): FillArrays {
  // A polity painted at some level is filled; one painted at none — a tribe, an uncoloured polity alone — is not.
  const levels = options.tintLevels
  if (levels.length === 0) throw new Error('fill layer: no tint level given')
  const filled = (polity: number): boolean => levels.some((level) => level[polity])
  // 1. Count the vertices and indices of the filled polities, so every buffer is allocated at its exact size.
  let vertices = 0
  let corners = 0
  options.fills.forEach((fill, i) => {
    if (!filled(i)) return
    vertices += Math.floor(fill.vertices.length / 2)
    corners += fill.indices.length
  })
  // 2. One position buffer, one tint buffer per level, one index buffer.
  const positions = new Float32Array(vertices * 3)
  const tints = levels.map(() => new Uint8Array(vertices * TINT_BYTES))
  const bandDepth = new Uint8Array(vertices)
  const bandKm = levels.map(() => new Float32Array(vertices))
  const indices = new Uint32Array(corners)
  // 3. Write each filled polity's triangles, vertices and tints, one polity after the other.
  let at = 0
  let corner = 0
  options.fills.forEach((fill, i) => {
    if (!filled(i)) return
    // Its triangles, shifted past the vertices of the polities written before it.
    for (const index of fill.indices) indices[corner++] = at + index
    writeBand(fill, polityBandDepth(options.bandDepths, i), { bandDepth, bandKm }, at)
    at = writeFill(fill.vertices, polityTints(levels, i), { positions, tints }, at, options)
  })
  return { positions, tints, bandDepth, bandKm, indices }
}

/**
 * One filled polity's band depth.
 * @param depths - each polity's band depth
 * @param polity - the polity's index in the fills
 * @returns its depth, `0` for none
 * @throws when it has none — the depths are settled one per region, so a defect
 */
function polityBandDepth(depths: readonly number[], polity: number): number {
  const depth = depths[polity]
  if (depth === undefined)
    throw new Error(`fill layer: polity ${String(polity)} is filled but has no band depth`)
  return depth
}

/**
 * Write one polity's band: its depth over its whole run, and its distances at every level.
 * @param fill - the polity's fill, a banded one with its distances
 * @param depth - its band depth, `0` for a sovereign
 * @param buffers - the buffers, written in place
 * @param buffers.bandDepth - one byte per vertex
 * @param buffers.bandKm - one float per vertex, one array per level
 * @param at - the first vertex to write
 * @throws when a vassal has no distances, or a level holds not one per vertex — its cut was not measured for the band
 */
function writeBand(
  fill: IndexedFill,
  depth: number,
  buffers: { bandDepth: Uint8Array; bandKm: readonly Float32Array[] },
  at: number
): void {
  const count = Math.floor(fill.vertices.length / 2)
  // A sovereign measured wears its own band (depth nought, the dev's trial of 2026-11-09); a vassal must be measured.
  const measured = fill.levelKm
  if (measured === undefined) {
    if (depth > 0)
      throw new Error(
        `fill layer: a vassal of depth ${String(depth)} was cut without its band's distances`
      )
    // Unmeasured: deep inside, its colour whole — never a distance of nought, which would put it all in its band.
    for (const level of buffers.bandKm) level.fill(UNMEASURED_BAND_KM, at, at + count)
    return
  }
  buffers.bandDepth.fill(depth, at, at + count)
  // One level of distances per level of tints, exactly: a file or a cut of another depth is a defect, said — never a
  // level laid with another level's distances, which would draw the band along the wrong edges (review QUAL-001).
  if (measured.length !== buffers.bandKm.length)
    throw new Error(
      `fill layer: a polity's band holds ${String(measured.length)} levels for ${String(buffers.bandKm.length)} levels of tints`
    )
  buffers.bandKm.forEach((level, index) => {
    const distances = measured[index]
    if (distances?.length !== count)
      throw new Error(
        `fill layer: a polity's band holds ${String(distances?.length ?? 0)} distances for ${String(count)} vertices`
      )
    level.set(distances, at)
  })
}

/**
 * One filled polity's tint at every level — `null` where it is left bare: an uncoloured polity close up, or a vassal
 * from afar while it wears an uncoloured suzerain's colour (CARTO-445).
 * @param levels - each level's tints, one per polity
 * @param polity - the polity's index in the fills
 * @returns its tint at each level, level 0 first
 */
function polityTints(levels: FillGeometry['tintLevels'], polity: number): (RgbColor | null)[] {
  return levels.map((level) => level[polity] ?? null)
}

/**
 * Write one polity's vertices: each placed on the relief, then its tint at every level over the whole run.
 *
 * One tight loop per buffer, no call per vertex but the plane's (ATLAS-333): the 2.17 million vertices of 1100 took
 * ~420 ms of the page in Chrome when each read its four nodes through a reader and wrote its tints through a
 * `forEach` (measured 2026-11-08) — and shared, a fifth as many are placed.
 * @param fill - the polity's distinct vertices, flat `u, v`
 * @param own - its tint at every level
 * @param buffers - the buffers, written in place
 * @param buffers.positions - three floats per vertex
 * @param buffers.tints - four bytes per vertex, one array per level
 * @param at - the first vertex to write
 * @param surface - the surface the vertices are laid on
 * @returns the vertex after the last one written
 */
function writeFill(
  fill: Float32Array,
  own: readonly (RgbColor | null)[],
  buffers: { positions: Float32Array; tints: readonly Uint8Array[] },
  at: number,
  surface: FillSurface
): number {
  const { positions, tints } = buffers
  const { grid, nodes, worldWidth, worldDepth } = surface
  // Whole vertices only: a trailing lone float would be half a vertex, and is skipped.
  const count = Math.floor(fill.length / 2)
  for (let i = 0; i < count; i++) {
    // Indices the loop keeps in range (`noUncheckedIndexedAccess`): the `NaN` never stands in for anything.
    const u = fill[2 * i] ?? Number.NaN
    const v = fill[2 * i + 1] ?? Number.NaN
    // Place the vertex in world space, its height read from the plane of the relief cell under it.
    const p = 3 * (at + i)
    positions[p] = (u - 0.5) * worldWidth
    positions[p + 1] = planeHeightIn(u, v, grid, nodes)
    positions[p + 2] = (v - 0.5) * worldDepth
  }
  // Its polity's tint at every level, over the whole run.
  own.forEach((tint, level) => {
    const bytes = tints[level]
    if (bytes) paintRun(bytes, tint, at, count)
  })
  return at + count
}

/**
 * One tint over a run of vertices, four bytes each — the colour and `255`, or four zeros for a level left bare.
 * @param bytes - the tint buffer
 * @param tint - the colour, `null` for none
 * @param from - the first vertex
 * @param count - how many vertices
 */
function paintRun(bytes: Uint8Array, tint: RgbColor | null, from: number, count: number): void {
  // A bare level stays at the zeros the buffer was allocated with.
  if (tint === null) return
  const { r, g, b } = tint
  const end = TINT_BYTES * (from + count)
  for (let p = TINT_BYTES * from; p < end; p += TINT_BYTES) {
    bytes[p] = r
    bytes[p + 1] = g
    bytes[p + 2] = b
    bytes[p + 3] = 255
  }
}
