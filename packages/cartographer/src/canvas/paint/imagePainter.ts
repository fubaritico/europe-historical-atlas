/**
 * The reference images laid over the map (CARTO-697): each one a plate of a historical atlas the
 * author traces over. They are drawn flat, with the file's own pixels carried onto the image's corners by one affine
 * map — exact for a move, a scale, a turn and a shear; the perspective and the envelope of EHA-699 replace the map by
 * a mesh and leave this module's seam as it is.
 */

/** The part of the 2D context the images need. */
export interface ImageCanvas {
  /** Start a new path. */
  beginPath: () => void
  /** Move the pen without drawing. */
  moveTo: (x: number, y: number) => void
  /** Draw to a point. */
  lineTo: (x: number, y: number) => void
  /** Join the path back to its start. */
  closePath: () => void
  /** Stroke the current path. */
  stroke: () => void
  /** The current stroke colour. */
  strokeStyle: string | CanvasGradient | CanvasPattern
  /** The current stroke width. */
  lineWidth: number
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
  /** The four corners on screen, to outline the image selected; `null` for an image not selected. */
  frame: readonly (readonly [number, number])[] | null
}

/** How the selected image's frame is drawn. */
export interface FrameStyle {
  /** The colour of its line. */
  stroke: string
  /** Its width, in screen pixels. */
  width: number
}

/**
 * Lay the images, back to front, each under its own transform and opacity; the selected one is then outlined, at full
 * strength, over them all. The context's state is saved and restored around each one, so what follows is drawn as before.
 * @param ctx - the context to draw into
 * @param images - the images, back to front
 * @param frame - how the selected image's frame is drawn
 * @returns nothing
 */
export function paintImages(
  ctx: ImageCanvas,
  images: readonly ImageOnScreen[],
  frame: FrameStyle
): void {
  for (const { image, natural, affine, alpha } of images) {
    ctx.save()
    ctx.setTransform(...affine)
    ctx.globalAlpha = alpha
    ctx.drawImage(image, 0, 0, natural.width, natural.height)
    ctx.restore()
  }
  const framed = images.filter(({ frame: corners }) => corners !== null)
  if (framed.length === 0) return
  ctx.save()
  ctx.strokeStyle = frame.stroke
  ctx.lineWidth = frame.width
  for (const { frame: corners } of framed) {
    if (corners === null) continue
    ctx.beginPath()
    corners.forEach(([x, y], index) => {
      if (index === 0) ctx.moveTo(x, y)
      else ctx.lineTo(x, y)
    })
    ctx.closePath()
    ctx.stroke()
  }
  ctx.restore()
}
