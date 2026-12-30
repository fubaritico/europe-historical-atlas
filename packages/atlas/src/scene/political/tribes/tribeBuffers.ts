/**
 * The tribes' geometry: every patch's triangles placed on the relief, each vertex carrying the tribe's colour, its
 * distance to the tribe's outline and to the others' ground, and whether it is dry.
 */

import { planeHeightIn } from '@europe-historical-atlas/core/pipeline/gridDrape'

import type { TintSurface } from '../tintOnRelief'
import type { TribeStyle } from '@europe-historical-atlas/core/data/tribes'
import type { TribePatch } from '@europe-historical-atlas/core/pipeline/tribePatches'

/**
 * Each style's number in the `tribeStyle` attribute, which the shader reads by thresholds at `0.5`, `1.5`, `2.5` and `3.5`: a
 * confederation's band, an outlined tribe's rim (CARTO-439), a tribe's margin and a distant country's rim (CARTO-447),
 * tribe 4's wide band (CARTO-808).
 */
export const TRIBE_STYLE_CODES: Readonly<Record<TribeStyle, number>> = {
  band: 0,
  outlined: 1,
  margin: 2,
  distant: 3,
  wide: 4,
}

/** What the tribes' geometry is built from: the patches, and the surface they are laid on. */
export interface TribeGeometry extends TintSurface {
  /** Each tribe's triangles, distances and colour — `tribePatches`' output. */
  patches: readonly TribePatch[]
}

/** Every tribe's vertices, ready to upload: one array per attribute. */
export interface TribeBuffers {
  /** Three floats per vertex, in world space. */
  positions: Float32Array
  /** Three bytes per vertex: the tribe's colour. */
  tints: Uint8Array
  /** The signed distance to the tribe's outline, km. */
  distances: Float32Array
  /** The signed distance to every other territory's ground, km. */
  claimed: Float32Array
  /** `1` dry, `0` wet. */
  land: Float32Array
  /** Each vertex's tribe style, as {@link TRIBE_STYLE_CODES} numbers it. */
  style: Float32Array
  /** The display level each vertex's tribe is drawn from, `0` for every level (ATLAS-828). */
  shownFrom: Float32Array
  /** The display level each vertex's tribe gives way at, `0` for one that lasts. */
  shownUntil: Float32Array
  /** Three indices a triangle, into every tribe's vertices — each patch's own, moved past the patches before it. */
  indices: Uint32Array
}

/**
 * How many vertices a patch has, checked against what it carries per vertex.
 * @param patch - the patch
 * @returns its vertex count
 * @throws when a per-vertex array is of another length, or an index names no vertex of the patch — built together, so a mismatch is a defect, and a
 *   guessed distance would fade a tribe from a line nobody drew
 */
function vertexCount(patch: TribePatch): number {
  const count = Math.floor(patch.vertices.length / 2)
  // Every per-vertex array must match the vertex count.
  for (const per of [patch.distances, patch.claimed, patch.land])
    if (per.length !== count)
      throw new Error(
        `tribe layer: ${String(count)} vertices but ${String(per.length)} distances or land values`
      )
  // And every index must name one of them: past them, it would draw another tribe's vertex.
  let highest = 0
  for (const index of patch.indices) highest = Math.max(highest, index)
  if (patch.indices.length % 3 !== 0 || (patch.indices.length > 0 && highest >= count))
    throw new Error(
      `tribe layer: ${String(patch.indices.length)} indices that are not triangles of its ${String(count)} vertices`
    )
  return count
}

/**
 * Write one patch's vertices, each laid on the relief plane under it.
 * @param patch - the patch
 * @param out - the buffers, written in place
 * @param at - the first vertex to write
 * @param surface - the surface the vertices are laid on
 * @returns the vertex after the last one written
 */
function writePatch(
  patch: TribePatch,
  out: TribeBuffers,
  at: number,
  surface: TintSurface
): number {
  const { vertices, tint } = patch
  const { grid, nodes, worldWidth, worldDepth } = surface
  const { positions, tints } = out
  const count = patch.distances.length
  // No array made per vertex and no call but the plane's (ATLAS-333): 343 ms of the page in Chrome for 1100's four
  // tribes when each vertex was written through two `set([…])` (measured 2026-11-08). Indices the loop keeps in range
  // (`noUncheckedIndexedAccess`) — `vertexCount` checked every length: the `NaN` never stands in for anything.
  for (let k = 0; k < count; k++) {
    const u = vertices[2 * k] ?? Number.NaN
    const v = vertices[2 * k + 1] ?? Number.NaN
    // Lay the vertex on the relief, then its colour beside it.
    const p = 3 * (at + k)
    positions[p] = (u - 0.5) * worldWidth
    positions[p + 1] = planeHeightIn(u, v, grid, nodes)
    positions[p + 2] = (v - 0.5) * worldDepth
    tints[p] = tint.r
    tints[p + 1] = tint.g
    tints[p + 2] = tint.b
  }
  // Its distances, ground and land, copied as they came.
  out.distances.set(patch.distances, at)
  out.claimed.set(patch.claimed, at)
  out.land.set(patch.land, at)
  out.style.fill(TRIBE_STYLE_CODES[patch.style], at, at + count)
  out.shownFrom.fill(patch.shownFrom, at, at + count)
  out.shownUntil.fill(patch.shownUntil ?? 0, at, at + count)
  return at + count
}

/**
 * The positions, colours, distances and land of every tribe's vertices, in world space.
 * @param options - the patches and the surface they are laid on
 * @returns the buffers, one entry per vertex in each, and three indices a triangle
 * @throws when a patch carries a different number of distances or land values than vertices, or an index past them
 */
export function tribeBuffers(options: TribeGeometry): TribeBuffers {
  // Count every vertex first, so each buffer is allocated once at its exact size.
  const vertices = options.patches.reduce((sum, patch) => sum + vertexCount(patch), 0)
  const out: TribeBuffers = {
    positions: new Float32Array(vertices * 3),
    tints: new Uint8Array(vertices * 3),
    distances: new Float32Array(vertices),
    claimed: new Float32Array(vertices),
    land: new Float32Array(vertices),
    style: new Float32Array(vertices),
    shownFrom: new Float32Array(vertices),
    shownUntil: new Float32Array(vertices),
    indices: new Uint32Array(options.patches.reduce((sum, patch) => sum + patch.indices.length, 0)),
  }
  // Then write the patches one after the other, each one's indices moved past the vertices before it.
  let at = 0
  let corner = 0
  for (const patch of options.patches) {
    out.indices.set(
      patch.indices.map((index) => index + at),
      corner
    )
    corner += patch.indices.length
    at = writePatch(patch, out, at, options)
  }
  return out
}
