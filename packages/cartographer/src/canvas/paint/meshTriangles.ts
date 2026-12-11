/**
 * The triangles a meshed image is painted with (EHA-699): each cell of the mesh is two triangles, and each triangle
 * carries the file's pixels onto the screen by one affine map — exact for a triangle, so a bend the one affine map of a
 * whole image cannot make is drawn, a little straighter than the true curve and as fine as the mesh. Pure arithmetic: the
 * painter holds the canvas calls.
 */

/** A point, in pixels. */
export type Pixel = readonly [number, number]

/** A triangle: three points. */
export type Triangle = readonly [Pixel, Pixel, Pixel]

/** The six numbers of `setTransform`: `x' = a·x + c·y + e`, `y' = b·x + d·y + f`. */
export type Affine = readonly [number, number, number, number, number, number]

/** A grid of points on screen: `columns × rows` cells, row by row from the top-left. */
export interface ScreenMesh {
  /** How many cells across. */
  columns: number
  /** How many cells down. */
  rows: number
  /** The `(columns + 1) × (rows + 1)` points, in screen pixels. */
  points: readonly Pixel[]
}

/** A triangle of the file and the triangle of the screen it lands on. */
export interface TrianglePair {
  /** In the file's pixels. */
  source: Triangle
  /** On the screen. */
  target: Triangle
}

/**
 * The affine map that carries one triangle onto another.
 * @param source - the triangle to carry
 * @param target - where its corners go
 * @returns the six numbers, or `null` when the source triangle has no area — nothing to carry
 */
export function triangleAffine(source: Triangle, target: Triangle): Affine | null {
  const [[sx0, sy0], [sx1, sy1], [sx2, sy2]] = source
  const [[tx0, ty0], [tx1, ty1], [tx2, ty2]] = target
  const det = (sx1 - sx0) * (sy2 - sy0) - (sx2 - sx0) * (sy1 - sy0)
  if (det === 0 || !Number.isFinite(det)) return null
  const a = ((tx1 - tx0) * (sy2 - sy0) - (tx2 - tx0) * (sy1 - sy0)) / det
  const c = ((tx2 - tx0) * (sx1 - sx0) - (tx1 - tx0) * (sx2 - sx0)) / det
  const b = ((ty1 - ty0) * (sy2 - sy0) - (ty2 - ty0) * (sy1 - sy0)) / det
  const d = ((ty2 - ty0) * (sx1 - sx0) - (ty1 - ty0) * (sx2 - sx0)) / det
  return [a, b, c, d, tx0 - a * sx0 - c * sy0, ty0 - b * sx0 - d * sy0]
}

/**
 * A triangle pushed outwards from its centre, so two neighbours overlap by a hair and no seam of the canvas's
 * anti-aliasing shows between them.
 * @param triangle - the triangle
 * @param by - how far each corner moves, in pixels
 * @returns the larger triangle
 */
export function grownTriangle(triangle: Triangle, by: number): Triangle {
  const cx = (triangle[0][0] + triangle[1][0] + triangle[2][0]) / 3
  const cy = (triangle[0][1] + triangle[1][1] + triangle[2][1]) / 3
  const push = ([x, y]: Pixel): Pixel => {
    const length = Math.hypot(x - cx, y - cy)
    return length === 0 ? [x, y] : [x + ((x - cx) / length) * by, y + ((y - cy) / length) * by]
  }
  return [push(triangle[0]), push(triangle[1]), push(triangle[2])]
}

/**
 * The two triangles of every cell of a mesh, with the file's pixels each carries.
 * @param mesh - the mesh on screen
 * @param natural - the file's size, which the whole mesh covers
 * @param natural.width
 * @param natural.height
 * @returns the pairs, cell by cell, row by row
 */
export function meshTriangles(
  mesh: ScreenMesh,
  natural: { width: number; height: number }
): TrianglePair[] {
  const { columns, rows, points } = mesh
  const pairs: TrianglePair[] = []
  const stride = columns + 1
  const at = (i: number, j: number): Pixel => points[j * stride + i] ?? [Number.NaN, Number.NaN]
  const file = (i: number, j: number): Pixel => [
    (i / columns) * natural.width,
    (j / rows) * natural.height,
  ]
  for (let j = 0; j < rows; j += 1) {
    for (let i = 0; i < columns; i += 1) {
      pairs.push(
        {
          source: [file(i, j), file(i + 1, j), file(i, j + 1)],
          target: [at(i, j), at(i + 1, j), at(i, j + 1)],
        },
        {
          source: [file(i + 1, j), file(i + 1, j + 1), file(i, j + 1)],
          target: [at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)],
        }
      )
    }
  }
  return pairs
}

/**
 * The box a mesh covers on screen, cut to the view, to size the layer a translucent image is painted in.
 * @param mesh - the mesh
 * @param view - the canvas's size
 * @param view.width - its width
 * @param view.height - its height
 * @returns the box in whole pixels, or `null` when none of the mesh is in view
 */
export function visibleBox(
  mesh: ScreenMesh,
  view: { width: number; height: number }
): { x: number; y: number; width: number; height: number } | null {
  let left = Infinity
  let top = Infinity
  let right = -Infinity
  let bottom = -Infinity
  for (const [x, y] of mesh.points) {
    left = Math.min(left, x)
    top = Math.min(top, y)
    right = Math.max(right, x)
    bottom = Math.max(bottom, y)
  }
  const x = Math.max(0, Math.floor(left))
  const y = Math.max(0, Math.floor(top))
  const width = Math.min(view.width, Math.ceil(right)) - x
  const height = Math.min(view.height, Math.ceil(bottom)) - y
  return width > 0 && height > 0 ? { x, y, width, height } : null
}
