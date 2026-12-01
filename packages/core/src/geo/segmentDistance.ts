/**
 * The distance from a point to a segment, one arithmetic for core (review ARCH-013, 2026-12-01: it was written in
 * `signedDistance` and again in `data/territoryAt`). Squared, so a query over many edges takes one square root for the
 * nearest rather than one per edge.
 */

/** A segment, `[x0, y0, x1, y1]`. */
export type Segment = readonly [number, number, number, number]

/**
 * The squared distance from a point to a segment, in the segment's own units — to the nearer end past either end, to
 * the point itself for a segment of no length.
 * @param x - the point's x
 * @param y - the point's y
 * @param segment - the segment
 * @returns the squared distance
 */
export function squaredDistanceToSegment(x: number, y: number, segment: Segment): number {
  const [x0, y0, x1, y1] = segment
  const dx = x1 - x0
  const dy = y1 - y0
  const length2 = dx * dx + dy * dy
  const t = length2 === 0 ? 0 : Math.max(0, Math.min(1, ((x - x0) * dx + (y - y0) * dy) / length2))
  const ex = x - (x0 + t * dx)
  const ey = y - (y0 + t * dy)
  return ex * ex + ey * ey
}
