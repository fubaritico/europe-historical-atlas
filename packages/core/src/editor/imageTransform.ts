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

/** How small a scale may go, as a share of the size at the press: an image is never dragged down to a point. */
const MIN_SCALE = 0.02

/**
 * The middle of four corners.
 * @param corners - the four corners
 * @returns their mean, in backdrop pixels — what the image turns about
 */
export function centreOf(corners: ImageCorners): ImagePoint {
  return [
    (corners[0][0] + corners[1][0] + corners[2][0] + corners[3][0]) / 4,
    (corners[0][1] + corners[1][1] + corners[2][1] + corners[3][1]) / 4,
  ]
}

/**
 * The image scaled, its proportions kept, by dragging one corner: the opposite corner stays, and the dragged one slides
 * along the diagonal to the nearest point to the pointer — so the box keeps its shape, perspective included.
 * @param corners - the four corners at the press
 * @param index - the corner dragged, 0 to 3
 * @param to - where the pointer is
 * @returns the four corners, scaled about the opposite corner
 */
export function proportionalCorners(
  corners: ImageCorners,
  index: number,
  to: ImagePoint
): ImageCorners {
  const [px, py] = corners[(index + 2) % 4] ?? [0, 0]
  const [cx, cy] = corners[index] ?? [0, 0]
  const along = (cx - px) ** 2 + (cy - py) ** 2
  const factor = along === 0 ? 1 : ((to[0] - px) * (cx - px) + (to[1] - py) * (cy - py)) / along
  return scaledAbout(corners, [px, py], Math.max(MIN_SCALE, factor))
}

/**
 * The corners scaled about a point.
 * @param corners - the four corners
 * @param pivot - the point that stays
 * @param factor - the scale, positive
 * @returns the four corners
 */
export function scaledAbout(
  corners: ImageCorners,
  pivot: ImagePoint,
  factor: number
): ImageCorners {
  const [a, b, c, d] = corners.map(([x, y]): ImagePoint => [
    pivot[0] + (x - pivot[0]) * factor,
    pivot[1] + (y - pivot[1]) * factor,
  ]) as unknown as [ImagePoint, ImagePoint, ImagePoint, ImagePoint]
  return [a, b, c, d]
}

/**
 * The corners turned about a point.
 * @param corners - the four corners
 * @param centre - the point they turn about
 * @param angle - the turn, in radians, positive clockwise on a screen whose y runs down
 * @returns the four corners
 */
export function rotatedCorners(
  corners: ImageCorners,
  centre: ImagePoint,
  angle: number
): ImageCorners {
  const cos = Math.cos(angle)
  const sin = Math.sin(angle)
  const [a, b, c, d] = corners.map(([x, y]): ImagePoint => {
    const dx = x - centre[0]
    const dy = y - centre[1]
    return [centre[0] + dx * cos - dy * sin, centre[1] + dx * sin + dy * cos]
  }) as unknown as [ImagePoint, ImagePoint, ImagePoint, ImagePoint]
  return [a, b, c, d]
}

/**
 * The turn from one point to another about a centre.
 * @param centre - the point they turn about
 * @param from - where the pointer was
 * @param to - where it is
 * @returns the angle, in radians
 */
export function angleBetween(centre: ImagePoint, from: ImagePoint, to: ImagePoint): number {
  return (
    Math.atan2(to[1] - centre[1], to[0] - centre[0]) -
    Math.atan2(from[1] - centre[1], from[0] - centre[0])
  )
}

/**
 * The middle of an edge of the box: edge 0 is the top, 1 the right, 2 the bottom, 3 the left.
 * @param corners - the four corners
 * @param edge - the edge, 0 to 3
 * @returns the middle of the line from corner `edge` to the next one
 */
export function edgeMiddle(corners: ImageCorners, edge: number): ImagePoint {
  const [ax, ay] = corners[edge] ?? [Number.NaN, Number.NaN]
  const [bx, by] = corners[(edge + 1) % 4] ?? [Number.NaN, Number.NaN]
  return [(ax + bx) / 2, (ay + by) / 2]
}

/**
 * The edge a point is on, by its middle — where its handle sits.
 * @param corners - the four corners, in backdrop pixels
 * @param point - the point, in backdrop pixels
 * @param radius - how far from the middle of an edge still counts, in backdrop pixels
 * @returns the index of the nearest edge within the radius, or `null`
 */
export function edgeAt(corners: ImageCorners, point: ImagePoint, radius: number): number | null {
  let nearest: number | null = null
  let nearestDistance = radius
  for (let edge = 0; edge < 4; edge += 1) {
    const [x, y] = edgeMiddle(corners, edge)
    const distance = Math.hypot(x - point[0], y - point[1])
    if (distance <= nearestDistance) {
      nearest = edge
      nearestDistance = distance
    }
  }
  return nearest
}

/**
 * The image stretched by dragging the middle of one edge: the opposite edge stays, the dragged one slides along the line
 * between the two middles to the nearest point to the pointer, and its two corners go with it — the width or the height
 * changes alone, the rest of the box keeps its shape.
 * @param corners - the four corners at the press
 * @param edge - the edge dragged, 0 to 3
 * @param to - where the pointer is
 * @returns the four corners
 */
export function stretchedCorners(
  corners: ImageCorners,
  edge: number,
  to: ImagePoint
): ImageCorners {
  const [mx, my] = edgeMiddle(corners, edge)
  const [ox, oy] = edgeMiddle(corners, (edge + 2) % 4)
  const length = (mx - ox) ** 2 + (my - oy) ** 2
  const factor = length === 0 ? 1 : ((to[0] - ox) * (mx - ox) + (to[1] - oy) * (my - oy)) / length
  const grown = Math.max(MIN_SCALE, factor)
  const dx = (grown - 1) * (mx - ox)
  const dy = (grown - 1) * (my - oy)
  const [a, b, c, d] = corners.map(([x, y], index): ImagePoint =>
    index === edge || index === (edge + 1) % 4 ? [x + dx, y + dy] : [x, y]
  ) as unknown as [ImagePoint, ImagePoint, ImagePoint, ImagePoint]
  return [a, b, c, d]
}
