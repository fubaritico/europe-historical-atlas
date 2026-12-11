/** The shapes a reference image is placed with (CARTO-697), and what is asked of them — in a file of their own, read by the image, its envelope and its mesh. */

/** A point, in backdrop pixels. */
export type ImagePoint = readonly [number, number]

/** The four corners of an image in backdrop pixels — top-left, top-right, bottom-right, bottom-left, in that order. */
export type ImageCorners = readonly [ImagePoint, ImagePoint, ImagePoint, ImagePoint]

/** The pixels of the file an image was opened from. */
export interface ImageSize {
  /** Width of the file, in pixels. */
  width: number
  /** Height of the file, in pixels. */
  height: number
}

/** The share of a length below which two numbers are one. */
const NEAR_ZERO = 1e-9

/**
 * Whether four corners form a convex quadrilateral, no corner folded in or crossed over — the only shapes a perspective
 * can carry a picture onto without turning it inside out.
 * @param corners - the four corners
 * @returns `true` when convex
 */
export function isConvexQuad(corners: ImageCorners): boolean {
  let sign = 0
  for (let i = 0; i < 4; i += 1) {
    const [ax, ay] = corners[i] ?? [0, 0]
    const [bx, by] = corners[(i + 1) % 4] ?? [0, 0]
    const [cx, cy] = corners[(i + 2) % 4] ?? [0, 0]
    const cross = (bx - ax) * (cy - by) - (by - ay) * (cx - bx)
    if (!Number.isFinite(cross) || Math.abs(cross) < NEAR_ZERO) return false
    if (sign !== 0 && Math.sign(cross) !== sign) return false
    sign = Math.sign(cross)
  }
  return true
}

/**
 * Whether the corners form a parallelogram — a move, a scale, a turn or a shear, which one affine map paints exactly.
 * @param corners - the four corners
 * @returns `true` when the fourth corner is where the other three put it
 */
export function isParallelogram(corners: ImageCorners): boolean {
  const [[x0, y0], [x1, y1], [x2, y2], [x3, y3]] = corners
  const scale = Math.max(
    1,
    Math.abs(x1 - x0),
    Math.abs(y1 - y0),
    Math.abs(x3 - x0),
    Math.abs(y3 - y0)
  )
  return Math.abs(x0 - x1 + x2 - x3) < scale * 1e-9 && Math.abs(y0 - y1 + y2 - y3) < scale * 1e-9
}
