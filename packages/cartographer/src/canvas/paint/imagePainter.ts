/**
 * The reference images laid over the map (CARTO-697): each one a plate of a historical atlas the
 * author traces over. They are drawn flat, with the file's own pixels carried onto the image's corners by one affine
 * map — exact for a move, a scale, a turn and a shear; the perspective and the envelope of EHA-699 replace the map by
 * a mesh and leave this module's seam as it is.
 */

/** The part of the 2D context the images need. */
export interface ImageCanvas {
  /** Replace the transform. */
  setTransform: (a: number, b: number, c: number, d: number, e: number, f: number) => void
  /** Lay an image in a rectangle. */
  drawImage: (image: CanvasImageSource, x: number, y: number, width: number, height: number) => void
  /** How opaque what is drawn next is, 0 to 1. */
  globalAlpha: number
  /** Push the state. */
  save: () => void
  /** Pop it. */
  restore: () => void
}

/** One image on screen: its pixels, where they go, and how opaque. */
export interface ImageOnScreen {
  /** The decoded file. */
  image: CanvasImageSource
  /** The file's pixels, to draw it whole. */
  natural: { width: number; height: number }
  /** The affine map from the file's pixels to the screen — `setTransform`'s six numbers. */
  affine: readonly [number, number, number, number, number, number]
  /** How opaque, 0 to 1. */
  alpha: number
}

/**
 * Lay the images, back to front, each under its own transform and opacity. The context's state is saved and restored
 * around each one, so what follows is drawn as before.
 * @param ctx - the context to draw into
 * @param images - the images, back to front
 * @returns nothing
 */
export function paintImages(ctx: ImageCanvas, images: readonly ImageOnScreen[]): void {
  for (const { image, natural, affine, alpha } of images) {
    ctx.save()
    ctx.setTransform(...affine)
    ctx.globalAlpha = alpha
    ctx.drawImage(image, 0, 0, natural.width, natural.height)
    ctx.restore()
  }
}
