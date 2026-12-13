import { boxRectCorners } from './imageMesh'
import { rowStretchOf, warpedBoxPoint } from './imageWarp'

import type { ImageCorners, ImagePoint, ImageSize } from './imageGeometry'
import type { MeshableImage } from './imageMesh'

/**
 * **Baking a bent picture** (EHA-699, the dev, 2026-12-11: « ça le cuit, et je peux l'étirer pour finir de faire un
 * Mercator »): the envelope laid into a new flat picture, which can then be bent again from where it stands. This is the
 * arithmetic of it — where the bent picture lies, how big the new file is and where its four corners go; the painting
 * is the canvas's.
 */

/** How many cells the baked mesh is cut into, each way — fine enough that a cone's arcs are arcs in the new file. */
export const BAKE_CELLS = 48

/** The longest side of the baked file, in pixels: a plate of a scan is large, and a bake must not outgrow the page. */
export const MAX_BAKE_SIDE = 4096

/** What painting a bake needs. */
export interface BakeFrame {
  /** The new file's size, in pixels. */
  size: ImageSize
  /** The old file's grid carried into the new file's pixels: `(columns + 1) × (rows + 1)` points, row by row. */
  mesh: { columns: number; rows: number; points: readonly ImagePoint[] }
  /** Where the new picture's four corners lie on the backdrop. */
  corners: ImageCorners
}

/**
 * Where a bent picture lies and how big its baked file is.
 *
 * The new file keeps the old one's scale — one box unit is the old file's width or height in pixels — unless it would
 * pass {@link MAX_BAKE_SIDE}, when it is scaled down to fit. It covers the whole bent picture, so a cone's bulge is not
 * cut off; what is outside the picture is transparent.
 * @param image - the picture
 * @param image.natural - its file's pixels
 * @param image.corners - where its box lies
 * @param image.warp - its envelope
 * @param image.stretch - its progressive stretch
 * @param image.stretchStart - where the stretch starts
 * @returns the frame, or `null` when the picture is flat, an envelope sends a point to infinity, or its corners cannot
 *   carry the bent picture
 */
export function bakeFrame(image: MeshableImage): BakeFrame | null {
  const { natural, warp } = image
  const stretch = rowStretchOf(image)
  if (warp === undefined && stretch === undefined) return null
  const box: ImagePoint[] = []
  for (let j = 0; j <= BAKE_CELLS; j += 1) {
    for (let i = 0; i <= BAKE_CELLS; i += 1) {
      box.push(warpedBoxPoint(warp, i / BAKE_CELLS, j / BAKE_CELLS, natural, stretch))
    }
  }
  if (box.some(([x, y]) => !Number.isFinite(x) || !Number.isFinite(y))) return null
  const xs = box.map(([x]) => x)
  const ys = box.map(([, y]) => y)
  const rect = {
    minX: Math.min(...xs),
    minY: Math.min(...ys),
    maxX: Math.max(...xs),
    maxY: Math.max(...ys),
  }
  const corners = boxRectCorners(image.corners, rect)
  if (corners === null) return null
  const wide = (rect.maxX - rect.minX) * natural.width
  const tall = (rect.maxY - rect.minY) * natural.height
  const fit = Math.min(1, MAX_BAKE_SIDE / Math.max(wide, tall))
  const size = {
    width: Math.max(1, Math.ceil(wide * fit)),
    height: Math.max(1, Math.ceil(tall * fit)),
  }
  const points = box.map(([x, y]): ImagePoint => [
    ((x - rect.minX) / (rect.maxX - rect.minX)) * size.width,
    ((y - rect.minY) / (rect.maxY - rect.minY)) * size.height,
  ])
  return { size, mesh: { columns: BAKE_CELLS, rows: BAKE_CELLS, points }, corners }
}
