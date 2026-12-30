/**
 * The fills' geometry: every filled triangle placed on the relief, with its territory's tint at each level of homage — and
 * a vassal's band (ATLAS-398): its depth of homage and each vertex's distance to its outline.
 *
 * The countries themselves are image tiles since 2026-12-14 (ATLAS-635, `imageTiles`): what lays triangles on the relief
 * now is the overlaps' hatches (`hatchBuffers`), a handful of small pieces a year.
 */

import { UNMEASURED_BAND_KM } from '../data/vassalBand'

import { planeHeightIn } from './gridDrape'

import type { FillGrid } from './fillTriangles'
import type { NodeHeights } from './gridDrape'
import type { IndexedFill } from './indexFill'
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

/** What the fills' geometry is built from: the triangles, their tints by level, and the surface. */
export interface FillGeometry extends FillSurface {
  /** Each territory's triangles, their vertices shared — the cut's output (`indexFill`). */
  fills: readonly IndexedFill[]
  /**
   * Each display level's tints, level 0 first, each one per territory in the fills' order. The last level
   * decides what is filled: `null` there leaves the territory unfilled at every level. A year with no homage
   * to reveal — a payload year — has one level.
   */
  tintLevels: readonly (readonly (RgbColor | null)[])[]
  /**
   * Each territory's band depth, in the fills' order (`core/data/vassalBand`): its depth of homage when it wears the
   * vassals' band — its fill then carries its distances (`bandKm`) — `0` for a territory that wears none.
   */
  bandDepths: readonly number[]
}

/** A fills' geometry, ready to be wrapped in buffers. */
export interface FillArrays {
  /** Three floats per vertex, in world space. */
  positions: Float32Array
  /** {@link TINT_BYTES} per vertex for each level of homage, level 0 first: the colour, and whether it is painted. */
  tints: Uint8Array[]
  /** Each vertex's territory band depth, `0` for a sovereign — one byte a vertex. */
  bandDepth: Uint8Array
  /**
   * One array per level of homage, level 0 first: each vertex's signed distance to the outline of the colour it wears
   * there, km (ATLAS-603); `UNMEASURED_BAND_KM` for a territory cut with no band to measure, so it wears its colour whole.
   */
  bandKm: Float32Array[]
  /** Three indices per triangle. */
  indices: Uint32Array
}

/**
 * The positions and per-level tints of every filled territory's vertices, in world space, and its triangles as indices.
 *
 * Two passes: the first counts the vertices and indices of the filled territories, so every buffer is allocated once at
 * its exact size; the second resolves each territory's tints and writes its vertices and its triangles. A vertex is never
 * shared between two territories: each has its own tints.
 * @param options - the fills, their tints by level, their band depths and the surface
 * @returns three floats per vertex, four bytes per vertex for each level — the tint, and whether it is painted (`255`) or
 *   left bare (`0`, CARTO-445) — the band's depth and distance per vertex,
 *   and three indices per triangle
 * @throws when no level is given — a defect, never a year with no tint; and when a banded territory's fill was cut
 *   without its distances, or has no depth — the cut and the settling read one registry
 */
export function fillBuffers(options: FillGeometry): FillArrays {
  // A territory painted at some level is filled; one painted at none — a tribe, an uncoloured territory alone — is not.
  const levels = options.tintLevels
  if (levels.length === 0) throw new Error('fill layer: no tint level given')
  const filled = (territory: number): boolean => levels.some((level) => level[territory])
  // 1. Count the vertices and indices of the filled territories, so every buffer is allocated at its exact size.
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
  // 3. Write each filled territory's triangles, vertices and tints, one territory after the other.
  let at = 0
  let corner = 0
  options.fills.forEach((fill, i) => {
    if (!filled(i)) return
    // Its triangles, shifted past the vertices of the territories written before it.
    for (const index of fill.indices) indices[corner++] = at + index
    writeBand(fill, territoryBandDepth(options.bandDepths, i), { bandDepth, bandKm }, at)
    at = writeFill(fill.vertices, territoryTints(levels, i), { positions, tints }, at, options)
  })
  return { positions, tints, bandDepth, bandKm, indices }
}

/**
 * One filled territory's band depth.
 * @param depths - each territory's band depth
 * @param territory - the territory's index in the fills
 * @returns its depth, `0` for none
 * @throws when it has none — the depths are settled one per region, so a defect
 */
function territoryBandDepth(depths: readonly number[], territory: number): number {
  const depth = depths[territory]
  if (depth === undefined)
    throw new Error(`fill layer: territory ${String(territory)} is filled but has no band depth`)
  return depth
}

/**
 * Write one territory's band: its depth over its whole run, and its distances at every level.
 * @param fill - the territory's fill, a banded one with its distances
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
      `fill layer: a territory's band holds ${String(measured.length)} levels for ${String(buffers.bandKm.length)} levels of tints`
    )
  buffers.bandKm.forEach((level, index) => {
    const distances = measured[index]
    if (distances?.length !== count)
      throw new Error(
        `fill layer: a territory's band holds ${String(distances?.length ?? 0)} distances for ${String(count)} vertices`
      )
    level.set(distances, at)
  })
}

/**
 * One filled territory's tint at every level — `null` where it is left bare: an uncoloured territory close up, or a vassal
 * from afar while it wears an uncoloured suzerain's colour (CARTO-445).
 * @param levels - each level's tints, one per territory
 * @param territory - the territory's index in the fills
 * @returns its tint at each level, level 0 first
 */
function territoryTints(
  levels: FillGeometry['tintLevels'],
  territory: number
): (RgbColor | null)[] {
  return levels.map((level) => level[territory] ?? null)
}

/**
 * Write one territory's vertices: each placed on the relief, then its tint at every level over the whole run.
 *
 * One tight loop per buffer, no call per vertex but the plane's (ATLAS-333): the 2.17 million vertices of 1100 took
 * ~420 ms of the page in Chrome when each read its four nodes through a reader and wrote its tints through a
 * `forEach` (measured 2026-11-08) — and shared, a fifth as many are placed.
 * @param fill - the territory's distinct vertices, flat `u, v`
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
  // Its territory's tint at every level, over the whole run.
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
