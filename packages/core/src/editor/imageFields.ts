import { centreOf, movedCorners, rotatedCorners, scaledAbout } from './imageTransform'

import type { ImageCorners, ImagePoint } from './imageGeometry'

/**
 * The numbers of an image's **Transformation** (EHA-699, the dev, 2026-12-11 — « comme son panneau Transformation
 * d'Illustrator »): where its centre is, how wide and how tall it is, how far it is turned and how far it is slanted.
 * They are read from the four corners and written back to them, so the corners stay the one truth and a perspective the
 * author set by hand is kept.
 *
 * **What a width is for a picture in perspective.** The mean of its top and bottom edges; the height is the mean of the
 * left and right ones. The *axes* are the line from the middle of the left side to the middle of the right (across), and
 * from the middle of the top to the middle of the bottom (down). Changing a number moves the corners along those axes
 * about the centre, so a flat picture gets exactly what the field says and a picture in perspective keeps its shape.
 * Lengths are in backdrop pixels, angles in degrees.
 */

/** The six numbers of a transformation. */
export interface TransformValues {
  /** The centre's `x`, in backdrop pixels. */
  x: number
  /** The centre's `y`, in backdrop pixels. */
  y: number
  /** The width, in backdrop pixels. */
  width: number
  /** The height, in backdrop pixels. */
  height: number
  /** The turn of the across axis, in degrees, positive clockwise on a screen whose `y` runs down. */
  angle: number
  /** How far the down axis leans from the perpendicular of the across axis, in degrees; 0 for a rectangle. */
  skew: number
}

/** Which number. */
export type TransformField = keyof TransformValues

/** How far a slant may go, in degrees: past it the two axes would lie on one line. */
export const MAX_SKEW = 89

/** The lowest width or height a field accepts, in backdrop pixels. */
export const MIN_SIZE = 1

/** The highest width or height a field offers, in backdrop pixels — wider than any backdrop. */
export const MAX_SIZE = 100_000

/** The range of a rotation, in degrees. */
export const ANGLE_RANGE = { min: -180, max: 180 } as const

/**
 * The distance between two points.
 * @param a - one point
 * @param b - the other
 * @returns their distance
 */
function distance(a: ImagePoint, b: ImagePoint): number {
  return Math.hypot(a[0] - b[0], a[1] - b[1])
}

/**
 * The middle of two points.
 * @param a - one point
 * @param b - the other
 * @returns their middle
 */
function middle(a: ImagePoint, b: ImagePoint): ImagePoint {
  return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]
}

/**
 * A turn brought into −180…180.
 * @param degrees - the turn
 * @returns the same turn, in range
 */
function normalised(degrees: number): number {
  const turned = ((((degrees + 180) % 360) + 360) % 360) - 180
  return turned
}

/**
 * The two axes of the picture, as angles in radians: across (from the middle of the left side to the middle of the
 * right) and down (from the middle of the top to the middle of the bottom).
 * @param corners - the four corners
 * @returns the two angles
 */
function axesOf(corners: ImageCorners): { across: number; down: number } {
  const [a, b, c, d] = corners
  const across = middle(b, c)
  const left = middle(a, d)
  const down = middle(d, c)
  const top = middle(a, b)
  return {
    across: Math.atan2(across[1] - left[1], across[0] - left[0]),
    down: Math.atan2(down[1] - top[1], down[0] - top[0]),
  }
}

/**
 * The numbers of a transformation, read from the corners.
 * @param corners - the four corners, in backdrop pixels
 * @returns the six numbers
 */
export function transformValues(corners: ImageCorners): TransformValues {
  const [a, b, c, d] = corners
  const [x, y] = centreOf(corners)
  const { across, down } = axesOf(corners)
  return {
    x,
    y,
    width: (distance(a, b) + distance(d, c)) / 2,
    height: (distance(a, d) + distance(b, c)) / 2,
    angle: normalised((across * 180) / Math.PI),
    skew: normalised(((down - across) * 180) / Math.PI - 90),
  }
}

/**
 * The corners with the unit axes of the picture rebuilt: each corner as a part along the across axis and a part along
 * the down axis, put together again on new axes — what a scale of one axis and a change of the slant both are.
 * @param corners - the four corners
 * @param across - the new across direction, in radians
 * @param down - the new down direction, in radians
 * @param factors - how much each part is multiplied by
 * @param factors.width - the part along the across axis
 * @param factors.height - the part along the down axis
 * @returns the four corners, or `null` when the two axes lie on one line
 */
function recomposed(
  corners: ImageCorners,
  across: number,
  down: number,
  factors: { width: number; height: number }
): ImageCorners | null {
  const old = axesOf(corners)
  const [cx, cy] = centreOf(corners)
  const oldU: ImagePoint = [Math.cos(old.across), Math.sin(old.across)]
  const oldV: ImagePoint = [Math.cos(old.down), Math.sin(old.down)]
  const determinant = oldU[0] * oldV[1] - oldU[1] * oldV[0]
  if (Math.abs(determinant) < 1e-9) return null
  const newU: ImagePoint = [Math.cos(across), Math.sin(across)]
  const newV: ImagePoint = [Math.cos(down), Math.sin(down)]
  const [a, b, c, d] = corners.map(([x, y]): ImagePoint => {
    const dx = x - cx
    const dy = y - cy
    const along = (dx * oldV[1] - dy * oldV[0]) / determinant
    const below = (oldU[0] * dy - oldU[1] * dx) / determinant
    const u = along * factors.width
    const v = below * factors.height
    return [cx + u * newU[0] + v * newV[0], cy + u * newU[1] + v * newV[1]]
  }) as unknown as [ImagePoint, ImagePoint, ImagePoint, ImagePoint]
  return [a, b, c, d]
}

/**
 * The corners with the width or the height changed.
 * @param corners - the four corners
 * @param field - `width` or `height`
 * @param value - the new size, in backdrop pixels
 * @param keepRatio - whether the other size follows in the same proportion
 * @returns the new corners, or `null` when the size is not positive
 */
function resized(
  corners: ImageCorners,
  field: 'width' | 'height',
  value: number,
  keepRatio: boolean
): ImageCorners | null {
  if (!(value >= MIN_SIZE)) return null
  const now = transformValues(corners)
  const factor = value / (field === 'width' ? now.width : now.height)
  if (keepRatio) return scaledAbout(corners, centreOf(corners), factor)
  const { across, down } = axesOf(corners)
  return recomposed(corners, across, down, {
    width: field === 'width' ? factor : 1,
    height: field === 'height' ? factor : 1,
  })
}

/**
 * The corners with one number of the transformation changed.
 * @param corners - the four corners, in backdrop pixels
 * @param field - which number
 * @param value - its new value
 * @param keepRatio - for a width or a height: change the other in the same proportion, so the picture is not deformed
 * @returns the new corners, or `null` when the value is not a number, a size is not positive, or a slant is out of
 *   range — the caller says so and keeps the corners
 */
export function withTransformField(
  corners: ImageCorners,
  field: TransformField,
  value: number,
  keepRatio = false
): ImageCorners | null {
  if (!Number.isFinite(value)) return null
  const now = transformValues(corners)
  const centre = centreOf(corners)
  switch (field) {
    case 'x':
      return movedCorners(corners, value - now.x, 0)
    case 'y':
      return movedCorners(corners, 0, value - now.y)
    case 'angle':
      return rotatedCorners(corners, centre, (normalised(value - now.angle) * Math.PI) / 180)
    case 'skew': {
      if (Math.abs(value) > MAX_SKEW) return null
      const { across } = axesOf(corners)
      return recomposed(corners, across, across + Math.PI / 2 + (value * Math.PI) / 180, {
        width: 1,
        height: 1,
      })
    }
    case 'width':
    case 'height':
      return resized(corners, field, value, keepRatio)
  }
}

/** How near the box's shape must be to the picture's own to count as untouched (a ratio of the ratios). */
const SAME_SHAPE = 1e-3

/** What {@link isImageAdjusted} reads of an image. */
export interface AdjustableImage {
  /** The picture's size, in its own pixels. */
  natural: { width: number; height: number }
  /** The box's corners. */
  corners: ImageCorners
  /** The envelope, if any. */
  warp?: unknown
  /** The progressive stretch, if any. */
  stretch?: number
  /** Where the stretch starts, if set. */
  stretchStart?: number
  /** The original this image was merged from, if any. */
  mergedFrom?: string
}

/**
 * Whether the author has begun to adjust an image (the dev, 2026-12-11: the gear of a row stays off « tant qu'on n'a pas
 * commencé à régler quelque chose »): it bends under an envelope, is stretched, turned, leaning, no longer the shape of its
 * picture, or is the merge of another. A plate only moved or scaled evenly is **not** adjusted.
 * @param image - the image
 * @returns `true` once something has been set
 */
export function isImageAdjusted(image: AdjustableImage): boolean {
  if (image.warp !== undefined || image.mergedFrom !== undefined) return true
  if ((image.stretch ?? 0) !== 0 || (image.stretchStart ?? 0) !== 0) return true
  const { width, height, angle, skew } = transformValues(image.corners)
  const shaped = width / height / (image.natural.width / image.natural.height)
  return Math.abs(angle) > 0.05 || Math.abs(skew) > 0.05 || Math.abs(shaped - 1) > SAME_SHAPE
}
