import { isConvexQuad } from './imageGeometry'

import type { ImageCorners, ImagePoint } from './imageGeometry'

/**
 * The gestures of the transformation box of a reference image (EHA-699), as arithmetic on its four corners: which corner
 * a point is on, the image moved whole, one corner dragged. The canvas holds the pointer; the corners it hands back are
 * what the store previews and records.
 */

/**
 * The corner a point is on.
 * @param corners - the four corners, in backdrop pixels
 * @param point - the point, in backdrop pixels
 * @param radius - how far from a corner still counts, in backdrop pixels
 * @returns the index of the nearest corner within the radius, or `null`
 */
export function cornerAt(corners: ImageCorners, point: ImagePoint, radius: number): number | null {
  let nearest: number | null = null
  let nearestDistance = radius
  corners.forEach(([x, y], index) => {
    const distance = Math.hypot(x - point[0], y - point[1])
    if (distance <= nearestDistance) {
      nearest = index
      nearestDistance = distance
    }
  })
  return nearest
}

/**
 * The corners moved together, the image carried whole.
 * @param corners - the four corners
 * @param dx - how far to the right, in backdrop pixels
 * @param dy - how far down, in backdrop pixels
 * @returns the four corners moved
 */
export function movedCorners(corners: ImageCorners, dx: number, dy: number): ImageCorners {
  const [a, b, c, d] = corners
  return [
    [a[0] + dx, a[1] + dy],
    [b[0] + dx, b[1] + dy],
    [c[0] + dx, c[1] + dy],
    [d[0] + dx, d[1] + dy],
  ]
}

/**
 * One corner taken to a point, the three others where they are.
 * @param corners - the four corners
 * @param index - which corner, 0 to 3
 * @param to - where it goes, in backdrop pixels
 * @returns the four corners, or `null` when the result is not a convex quadrilateral — a corner dragged past the
 *   others would turn the picture inside out, and the gesture leaves the image as it was
 */
export function cornerMoved(
  corners: ImageCorners,
  index: number,
  to: ImagePoint
): ImageCorners | null {
  const next = corners.map((corner, i) => (i === index ? to : corner)) as unknown as ImageCorners
  return isConvexQuad(next) ? next : null
}
