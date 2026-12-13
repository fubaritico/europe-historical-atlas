/**
 * A **reference image** (CARTO-697): a map plate loaded from the disk and laid over the map, so the author can
 * trace a country's borders over it. It is never part of the year — it belongs to the author's session, which is why
 * this module knows nothing of `YearDocument`.
 *
 * Its place is **four corners in backdrop pixels** (the Cartographer's own coordinate system), not a position and a
 * size: the transformation box of EHA-699 moves them one by one, and a corner is the one representation that holds a
 * move, a scale, a turn, a shear and a perspective alike. Opened, the four corners form a plain rectangle.
 */

import { MESH_CELLS, imageMesh, isMeshable, meshOutline } from './imageMesh'
import { clampImageWarp, clampRowStretch } from './imageWarp'

import type { ImageCorners, ImagePoint, ImageSize } from './imageGeometry'
import type { ImageWarp } from './imageWarp'

export type { ImageCorners, ImagePoint, ImageSize } from './imageGeometry'

/** One image laid over the map. */
export interface ReferenceImage {
  /** Unique within the session — how the list, the canvas and the selection name it. */
  id: string
  /** The file's name, shown in the *Images* panel. */
  name: string
  /** The file's own pixels — what the corners are laid over. */
  natural: ImageSize
  /** Where it lies on the backdrop. */
  corners: ImageCorners
  /** How its rectangle is bent before the corners carry it (EHA-699); absent for a flat image. */
  warp?: ImageWarp
  /**
   * How much the rows are stretched, from −100 to 100 (percent), absent for none — « Étirement progressif »
   * (the dev, 2026-12-11), apart from the envelope; it acts on the bent picture last.
   */
  stretch?: number
  /**
   * Where the stretch starts, from the bottom of the box up, from 0 to 100 (percent); absent for the bottom. Kept while
   * the stretch is 0, so a start set first, or a stretch dragged through 0, does not lose it.
   */
  stretchStart?: number
  /** How opaque, from 0 to 100. */
  opacity: number
  /**
   * Set aside: the original of an image that was merged (« Fusionner la transformation »), kept so « Réinitialiser » can
   * bring it back (the dev's mockup, 2026-12-11). Not painted, not under a click, and inert in the list, where its row
   * stays greyed; its file is kept beside the map as any.
   */
  hidden?: true
  /** The id of the hidden original this image was merged from, so « Réinitialiser » can bring it back. */
  mergedFrom?: string
  /**
   * Locked (CARTO-708, the dev, 2026-12-13: « pour ne pas sélectionner une image rendue transparente »): a click on the
   * map goes through it, to the image under it or to nothing; it is still set from its row and the menus.
   */
  locked?: true
}

/** The opacity an image opens with: fully opaque, as a layer does in `{Layers}`. */
export const DEFAULT_IMAGE_OPACITY = 100

/**
 * Lay an image on the backdrop **at its own size as the author sees it now**: one pixel of the file takes one screen
 * pixel at the view's scale, centred on the given point (the middle of the screen). « S'affiche à sa taille initiale »
 * (the ticket).
 * @param id - its id
 * @param name - the file's name
 * @param natural - the file's pixels
 * @param centre - where its centre goes, in backdrop pixels
 * @param scale - the view's scale, in screen pixels per backdrop pixel; positive
 * @returns the image, its corners a rectangle
 * @throws when the scale or the file's size is not a positive number — a view not yet framed has nothing to lay on
 */
export function placeReferenceImage(
  id: string,
  name: string,
  natural: ImageSize,
  centre: ImagePoint,
  scale: number
): ReferenceImage {
  if (!(scale > 0) || !(natural.width > 0) || !(natural.height > 0)) {
    throw new Error(
      `Cannot place the image "${name}": scale ${String(scale)}, size ${String(natural.width)}×${String(natural.height)}.`
    )
  }
  const halfWidth = natural.width / scale / 2
  const halfHeight = natural.height / scale / 2
  const [cx, cy] = centre
  return {
    id,
    name,
    natural,
    corners: [
      [cx - halfWidth, cy - halfHeight],
      [cx + halfWidth, cy - halfHeight],
      [cx + halfWidth, cy + halfHeight],
      [cx - halfWidth, cy + halfHeight],
    ],
    opacity: DEFAULT_IMAGE_OPACITY,
  }
}

/**
 * The affine map that carries the file's pixels onto three of its corners — what `setTransform` takes: `[a, b, c, d,
 * e, f]` with `x' = a·x + c·y + e` and `y' = b·x + d·y + f`. Exact while the corners form a parallelogram (a move, a
 * scale, a turn, a shear); the fourth corner is not read, so a perspective needs the mesh of EHA-699.
 * @param image - the image
 * @param project - how a backdrop point reaches the screen
 * @returns the six numbers
 */
export function imageAffine(
  image: ReferenceImage,
  project: (point: ImagePoint) => ImagePoint
): [number, number, number, number, number, number] {
  const [topLeft, topRight, , bottomLeft] = image.corners.map(project) as unknown as ImageCorners
  const { width, height } = image.natural
  const a = (topRight[0] - topLeft[0]) / width
  const b = (topRight[1] - topLeft[1]) / width
  const c = (bottomLeft[0] - topLeft[0]) / height
  const d = (bottomLeft[1] - topLeft[1]) / height
  return [a, b, c, d, topLeft[0], topLeft[1]]
}

/**
 * An opacity brought into 0–100.
 * @param opacity - what a slider gave
 * @returns the opacity clamped, or `null` for a value that is not a number (the caller says so)
 */
export function clampImageOpacity(opacity: number): number | null {
  if (!Number.isFinite(opacity)) return null
  return Math.min(100, Math.max(0, opacity))
}

/**
 * The list with one image's opacity changed.
 * @param images - the images
 * @param id - which one
 * @param opacity - the new opacity, from 0 to 100
 * @returns a new list, the others kept as they are; `null` when no image has that id or the opacity is not a number
 */
export function withImageOpacity(
  images: readonly ReferenceImage[],
  id: string,
  opacity: number
): readonly ReferenceImage[] | null {
  const clamped = clampImageOpacity(opacity)
  if (clamped === null || !images.some((held) => held.id === id)) return null
  return images.map((held) => (held.id === id ? { ...held, opacity: clamped } : held))
}

/**
 * The list with one image locked or unlocked.
 * @param images - the images
 * @param id - which one
 * @param locked - whether it is locked
 * @returns a new list, the others kept as they are; `null` when no image has that id or it is already so
 */
export function withImageLocked(
  images: readonly ReferenceImage[],
  id: string,
  locked: boolean
): readonly ReferenceImage[] | null {
  const held = images.find((image) => image.id === id)
  if (held === undefined || (held.locked === true) === locked) return null
  return images.map((image) => {
    if (image.id !== id) return image
    const { locked: _was, ...open } = image
    return locked ? { ...open, locked: true as const } : open
  })
}

/**
 * The list with one image's envelope changed.
 * @param images - the images
 * @param id - which one
 * @param warp - the new envelope, or `null` to flatten the image
 * @returns a new list, the others kept as they are; `null` when no image has that id, a value is not a number, or the
 *   corners cannot carry the envelope
 */
export function withImageWarp(
  images: readonly ReferenceImage[],
  id: string,
  warp: ImageWarp | null
): readonly ReferenceImage[] | null {
  const clamped = warp === null ? null : clampImageWarp(warp)
  if ((warp !== null && clamped === null) || !images.some((held) => held.id === id)) return null
  const next = images.map((held) => {
    if (held.id !== id) return held
    const { warp: _previous, ...flat } = held
    return clamped === null ? flat : { ...flat, warp: clamped }
  })
  // An envelope the corners cannot carry — a skewed box and a wide fan — is refused like a value out of reach.
  return next.every(isMeshable) ? next : null
}

/**
 * The list with one image's progressive stretch changed.
 * @param images - the images
 * @param id - which one
 * @param stretch - how much, from −100 to 100 (percent)
 * @param stretchStart - where it starts, from the bottom up, from 0 to 100 (percent)
 * @returns a new list, the others kept as they are; `null` when no image has that id, a value is not a number, or the
 *   corners cannot carry the stretched picture
 */
export function withImageStretch(
  images: readonly ReferenceImage[],
  id: string,
  stretch: number,
  stretchStart: number
): readonly ReferenceImage[] | null {
  const clamped = clampRowStretch({ amount: stretch, start: stretchStart })
  if (clamped === null || !images.some((held) => held.id === id)) return null
  const next = images.map((held) => {
    if (held.id !== id) return held
    const { stretch: _amount, stretchStart: _start, ...rest } = held
    // The start is the author's even while the amount is 0: dropped with it, « Départ » could not be set first, and a
    // stretch dragged through 0 would lose it.
    return {
      ...rest,
      ...(clamped.amount === 0 ? {} : { stretch: clamped.amount }),
      ...(clamped.start === 0 ? {} : { stretchStart: clamped.start }),
    }
  })
  return next.every(isMeshable) ? next : null
}

/**
 * The list with one image's four corners moved.
 * @param images - the images
 * @param id - which one
 * @param corners - where the corners go
 * @returns a new list, the others kept as they are; `null` when no image has that id, or the corners are not a convex
 *   quadrilateral that can carry the envelope — a corner dragged past the others would turn the picture inside out
 */
export function withImageCorners(
  images: readonly ReferenceImage[],
  id: string,
  corners: ImageCorners
): readonly ReferenceImage[] | null {
  if (!images.some((held) => held.id === id)) return null
  const next = images.map((held) => (held.id === id ? { ...held, corners } : held))
  return next.every(isMeshable) ? next : null
}

/**
 * The outline of an image on the backdrop: its four corners, or — once bent — the border of its mesh, whose edges are
 * curves. What a click on the image is tested against.
 * @param image - the image
 * @returns the polygon, in backdrop pixels
 */
function outlineOf(image: ReferenceImage): readonly ImagePoint[] {
  return image.warp === undefined && image.stretch === undefined
    ? image.corners
    : meshOutline(imageMesh(image, MESH_CELLS, MESH_CELLS))
}

/**
 * The image under a point, the one laid over the others first — never a hidden one, nor a locked one: a click goes
 * through it (CARTO-708).
 * @param images - the images, back to front
 * @param point - a point, in backdrop pixels
 * @returns the id of the topmost image whose outline encloses the point, or `null`
 */
export function imageIdAt(images: readonly ReferenceImage[], point: ImagePoint): string | null {
  for (const image of [...images].reverse()) {
    if (image.hidden === true || image.locked === true) continue
    if (insideOutline(outlineOf(image), point)) return image.id
  }
  return null
}

/**
 * Whether a point lies inside a polygon, by the even-odd rule.
 * @param outline - the polygon's corners, in order
 * @param point - the point
 * @returns `true` when inside
 */
function insideOutline(outline: readonly ImagePoint[], point: ImagePoint): boolean {
  const [x, y] = point
  let inside = false
  outline.forEach(([xi, yi], i) => {
    const [xj, yj] = outline[(i + outline.length - 1) % outline.length] ?? [xi, yi]
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside
  })
  return inside
}
