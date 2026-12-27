/**
 * The signed distance to a set of rings **with its corners rounded inside** — what tribe 4's heart of colour
 * is drawn from (CARTO-808, the dev, 2026-12-27: *« beaucoup plus ronde »*). A plain inner offset keeps every corner of
 * the outline and adds the ones of its middle line; blurred, the distance has none left, so any line drawn at one depth
 * is a round one.
 *
 * **The outline itself is untouched**: near it, and outside, the answer is the plain distance.
 */

import { gridSpanOf, paddedBox, signedDistanceField } from './signedDistance'

import type { GeoBounds } from './mercator'
import type { GridPoint, SignedDistance } from './signedDistance'

/** The depth down to which the plain distance is kept, km: the outline's own cells, never the heart's limit. */
export const KEPT_EDGE_KM = 10

/** Cells of the blurred grid per rounding length: enough for a smooth read between them. */
const CELLS_PER_ROUND = 5

/** The most cells a side of the blurred grid may have — a people as wide as the frame stays a fraction of a second. */
const MAX_CELLS = 400

/** How far the blur looks, in rounding lengths. */
const KERNEL_REACH = 2.5

/**
 * Blur one axis of a grid by a normalised bell, the edge values carried on past the edge.
 * @param from - the values, row by row
 * @param width - the grid's width
 * @param height - its height
 * @param sigma - the bell's spread along this axis, in cells
 * @param along - whether it runs along the rows or down the columns
 * @returns the values blurred
 */
function blurAxis(
  from: Float64Array,
  width: number,
  height: number,
  sigma: number,
  along: 'row' | 'column'
): Float64Array {
  const radius = Math.ceil(KERNEL_REACH * sigma)
  const weights = Array.from({ length: 2 * radius + 1 }, (_, k) =>
    Math.exp(-((k - radius) ** 2) / (2 * sigma * sigma))
  )
  const total = weights.reduce((sum, weight) => sum + weight, 0)
  const out = new Float64Array(from.length)
  for (let row = 0; row < height; row++) {
    for (let col = 0; col < width; col++) {
      let sum = 0
      weights.forEach((weight, k) => {
        const step = k - radius
        const x = along === 'row' ? Math.min(width - 1, Math.max(0, col + step)) : col
        const y = along === 'column' ? Math.min(height - 1, Math.max(0, row + step)) : row
        sum += weight * (from[y * width + x] ?? Number.NaN)
      })
      out[row * width + col] = sum / total
    }
  }
  return out
}

/**
 * Build the signed distance to a set of rings, rounded inside.
 * @param rings - the rings, in the grid's normalized coordinates, outer and holes alike
 * @param bounds - the grid's geographic bounds
 * @param reachKm - the depth the caller reads; measured deeper by what the rounding needs
 * @param roundKm - the length corners are rounded over, km, above zero
 * @returns the distance in kilometres, negative inside: the plain one outside and down to {@link KEPT_EDGE_KM}, the
 *   rounded one deeper — never less deep than that edge, so the outline keeps its band
 */
export function roundedDistanceField(
  rings: readonly (readonly GridPoint[])[],
  bounds: GeoBounds,
  reachKm: number,
  roundKm: number
): SignedDistance {
  const plain = signedDistanceField(rings, bounds, reachKm + KERNEL_REACH * roundKm)
  const box = paddedBox(rings, bounds, 0)
  if (box === null) return plain
  // What the rounding length spans on each axis, at the box's middle.
  const { u: spanU, v: spanV } = gridSpanOf(roundKm, (box.v0 + box.v1) / 2, bounds)
  const width = cellsOver(box.u1 - box.u0, spanU)
  const height = cellsOver(box.v1 - box.v0, spanV)
  const stepU = (box.u1 - box.u0) / (width - 1)
  const stepV = (box.v1 - box.v0) / (height - 1)
  // A box with no width or no height encloses nothing to round.
  if (!(stepU > 0) || !(stepV > 0)) return plain
  const values = new Float64Array(width * height)
  for (let row = 0; row < height; row++)
    for (let col = 0; col < width; col++)
      values[row * width + col] = plain(box.u0 + col * stepU, box.v0 + row * stepV)
  const blurred = blurAxis(
    blurAxis(values, width, height, spanU / stepU, 'row'),
    width,
    height,
    spanV / stepV,
    'column'
  )
  return (u, v) => {
    const own = plain(u, v)
    // Outside, on the edge, or not a number: the plain distance.
    if (!(own < -KEPT_EDGE_KM)) return own
    const x = Math.min(width - 1, Math.max(0, (u - box.u0) / stepU))
    const y = Math.min(height - 1, Math.max(0, (v - box.v0) / stepV))
    const col = Math.min(width - 2, Math.floor(x))
    const row = Math.min(height - 2, Math.floor(y))
    const at = (c: number, r: number): number => blurred[r * width + c] ?? Number.NaN
    const top = at(col, row) + (at(col + 1, row) - at(col, row)) * (x - col)
    const bottom = at(col, row + 1) + (at(col + 1, row + 1) - at(col, row + 1)) * (x - col)
    return Math.min(-KEPT_EDGE_KM, top + (bottom - top) * (y - row))
  }
}

/**
 * How many cells a side of the blurred grid has.
 * @param side - the side's length, in the grid's units
 * @param round - the rounding length along it, in the same units
 * @returns the count, two at least
 */
function cellsOver(side: number, round: number): number {
  return Math.min(MAX_CELLS, Math.max(2, Math.ceil((side / round) * CELLS_PER_ROUND) + 1))
}
