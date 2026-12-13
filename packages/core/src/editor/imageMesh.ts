import { isConvexQuad } from './imageGeometry'
import { rowStretchOf, warpedBoxPoint } from './imageWarp'

import type { ImageCorners, ImagePoint, ImageSize } from './imageGeometry'
import type { ImageWarp } from './imageWarp'

/**
 * The image as a grid of points on the backdrop (EHA-699): the file's grid carried through the envelope into the box,
 * then through the four corners onto the map by a true perspective. The canvas paints a cell between four nodes with two
 * triangles; the hit test follows the border. Pure arithmetic, no canvas.
 */

/** What a mesh is made from: the file, where its box lies, its envelope and its progressive stretch. */
export interface MeshableImage {
  /** The file's pixels. */
  natural: ImageSize
  /** Where its box lies. */
  corners: ImageCorners
  /** Its envelope, if any. */
  warp?: ImageWarp | undefined
  /** How much it is stretched, in percent, if at all. */
  stretch?: number | undefined
  /** Where the stretch starts, from the bottom, in percent. */
  stretchStart?: number | undefined
}

/**
 * How many cells a meshed image is cut into, each way — by the painter, by the hit test and by `isMeshable`. One number
 * for all three: the gate checks the very nodes the others compute, so what it accepts they can mesh (on an arc the
 * perspective's divisor can vanish between the nodes of a coarser grid).
 */
export const MESH_CELLS = 16

/** The share of a length below which two numbers are one. */
const NEAR_ZERO = 1e-9

/** The eight numbers of a perspective map from the unit square to a quadrilateral. */
interface Quad {
  a: number
  b: number
  c: number
  d: number
  e: number
  f: number
  g: number
  h: number
}

/**
 * The perspective map from the unit square onto four corners (Heckbert's projective mapping): the box's corners go
 * exactly to the four, a parallelogram giving the plain affine map.
 * @param corners - top-left, top-right, bottom-right, bottom-left
 * @returns the eight numbers
 */
function quadOf(corners: ImageCorners): Quad {
  const [[x0, y0], [x1, y1], [x2, y2], [x3, y3]] = corners
  const sx = x0 - x1 + x2 - x3
  const sy = y0 - y1 + y2 - y3
  if (Math.abs(sx) < NEAR_ZERO && Math.abs(sy) < NEAR_ZERO) {
    return { a: x1 - x0, b: x3 - x0, c: x0, d: y1 - y0, e: y3 - y0, f: y0, g: 0, h: 0 }
  }
  const dx1 = x1 - x2
  const dx2 = x3 - x2
  const dy1 = y1 - y2
  const dy2 = y3 - y2
  const det = dx1 * dy2 - dx2 * dy1
  const g = (sx * dy2 - dx2 * sy) / det
  const h = (dx1 * sy - sx * dy1) / det
  return {
    a: x1 - x0 + g * x1,
    b: x3 - x0 + h * x3,
    c: x0,
    d: y1 - y0 + g * y1,
    e: y3 - y0 + h * y3,
    f: y0,
    g,
    h,
  }
}

/**
 * Carry a point of the box onto the backdrop through the four corners.
 * @param quad - the corners' map
 * @param x - across the box
 * @param y - down the box
 * @returns the point, in backdrop pixels
 * @throws when the point is carried to infinity or behind the viewer — a skewed quadrilateral and an envelope that takes
 *   the box far out of itself can ask for it
 */
function quadPoint(quad: Quad, x: number, y: number): ImagePoint {
  const w = quad.g * x + quad.h * y + 1
  if (!(w > NEAR_ZERO))
    throw new Error('The corners cannot carry this envelope: a point is carried to infinity.')
  return [(quad.a * x + quad.b * y + quad.c) / w, (quad.d * x + quad.e * y + quad.f) / w]
}

/** A grid of points on the backdrop: `columns × rows` cells, row by row from the top-left, `(columns + 1) × (rows + 1)` points. */
export interface ImageMesh {
  /** How many cells across. */
  columns: number
  /** How many cells down. */
  rows: number
  /** The points, in backdrop pixels, row by row. */
  points: readonly ImagePoint[]
}

/**
 * The image as a grid of points on the backdrop: each node of the file's grid carried through the envelope into the box,
 * then through the four corners onto the map. A cell between four nodes is then painted by two triangles, each an affine
 * map of the file's pixels — how a bend the one affine map of a whole image cannot make is drawn on a 2D canvas.
 * @param image - the image
 * @param image.natural - the file's pixels
 * @param image.corners - where its box lies
 * @param image.warp - its envelope, if any
 * @param image.stretch - its progressive stretch, if any
 * @param image.stretchStart - where the stretch starts
 * @param columns - the cells across
 * @param rows - the cells down
 * @returns the grid
 * @throws when the corners are not a convex quadrilateral, the cells are not positive whole numbers, or the corners cannot
 *   carry the envelope
 */
export function imageMesh(image: MeshableImage, columns: number, rows: number): ImageMesh {
  if (!Number.isInteger(columns) || !Number.isInteger(rows) || columns < 1 || rows < 1) {
    throw new Error(`Cannot mesh an image in ${String(columns)} × ${String(rows)} cells.`)
  }
  if (!isConvexQuad(image.corners)) {
    throw new Error('Cannot mesh an image whose corners are not a convex quadrilateral.')
  }
  const quad = quadOf(image.corners)
  const stretch = rowStretchOf(image)
  const points: ImagePoint[] = []
  for (let j = 0; j <= rows; j += 1) {
    for (let i = 0; i <= columns; i += 1) {
      const [x, y] = warpedBoxPoint(image.warp, i / columns, j / rows, image.natural, stretch)
      points.push(quadPoint(quad, x, y))
    }
  }
  return { columns, rows, points }
}

/** A rectangle of the box, in box units (the box itself being 0 to 1 each way). */
export interface BoxRect {
  /** The left edge. */
  minX: number
  /** The top edge. */
  minY: number
  /** The right edge. */
  maxX: number
  /** The bottom edge. */
  maxY: number
}

/**
 * The four corners, on the backdrop, of a rectangle of the box — carried through the picture's own corners like any point
 * of the box, perspective included. What a picture baked from a bent one is placed by.
 * @param corners - where the box lies
 * @param rect - the rectangle, in box units
 * @returns the four corners, top-left first, clockwise; `null` when the corners are not a convex quadrilateral or carry a
 *   corner of the rectangle to infinity
 */
export function boxRectCorners(corners: ImageCorners, rect: BoxRect): ImageCorners | null {
  if (!isConvexQuad(corners)) return null
  const quad = quadOf(corners)
  const at = [
    [rect.minX, rect.minY],
    [rect.maxX, rect.minY],
    [rect.maxX, rect.maxY],
    [rect.minX, rect.maxY],
  ] as const
  if (at.some(([x, y]) => !(quad.g * x + quad.h * y + 1 > NEAR_ZERO))) return null
  const [a, b, c, d] = at.map(([x, y]) => quadPoint(quad, x, y))
  return a === undefined || b === undefined || c === undefined || d === undefined
    ? null
    : [a, b, c, d]
}

/**
 * Whether an image can be meshed: its corners convex and able to carry its envelope. What the store asks before it takes
 * a change of the corners or of the envelope, so the canvas is never handed a picture it cannot paint.
 * @param image - the image
 * @param image.natural - the file's pixels
 * @param image.corners - where its box lies
 * @param image.warp - its envelope, if any
 * @param image.stretch - its progressive stretch, if any
 * @param image.stretchStart - where the stretch starts
 * @returns `true` when a mesh can be made
 */
export function isMeshable(image: MeshableImage): boolean {
  try {
    imageMesh(image, MESH_CELLS, MESH_CELLS)
    return true
  } catch {
    return false
  }
}

/**
 * The outline of a mesh: its border points, clockwise from the top-left, each once — what frames a bent image and what a
 * click on it is tested against, its edges being curves and not the line between two corners.
 * @param mesh - the mesh
 * @param mesh.columns - the cells across
 * @param mesh.rows - the cells down
 * @param mesh.points - the nodes, row by row
 * @returns the border points
 */
export function meshOutline<P extends readonly [number, number]>(mesh: {
  columns: number
  rows: number
  points: readonly P[]
}): P[] {
  const { columns, rows, points } = mesh
  const at = (i: number, j: number): P => {
    const point = points[j * (columns + 1) + i]
    if (point === undefined) throw new Error('The mesh has fewer points than its cells need.')
    return point
  }
  const border: P[] = []
  for (let i = 0; i < columns; i += 1) border.push(at(i, 0))
  for (let j = 0; j < rows; j += 1) border.push(at(columns, j))
  for (let i = columns; i > 0; i -= 1) border.push(at(i, rows))
  for (let j = rows; j > 0; j -= 1) border.push(at(0, j))
  return border
}
