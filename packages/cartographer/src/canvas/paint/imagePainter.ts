/**
 * The reference images laid over the map (CARTO-697): each one a plate of a historical atlas the
 * author traces over. A flat image is drawn with the file's own pixels carried onto its corners by one affine map —
 * exact for a move, a scale, a turn and a shear. One with a perspective or an envelope (EHA-699) is drawn by a mesh: two
 * triangles a cell, each carried by an affine map of its own; the context only ever clips and transforms.
 */

import { grownTriangle, meshTriangles, triangleAffine, visibleBox } from './meshTriangles'

import type { ScreenMesh } from './meshTriangles'
import type { ImageSize } from '@europe-historical-atlas/core/editor/imageGeometry'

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
  /** Restrict what is drawn next to the current path. */
  clip: () => void
  /** Erase a rectangle. */
  clearRect: (x: number, y: number, width: number, height: number) => void
  /** Push the state. */
  save: () => void
  /** Pop it. */
  restore: () => void
}

/** A surface to paint a translucent mesh on before it is laid, so the seams between its triangles do not show. */
export interface ImageLayer {
  /** What to paint on. */
  ctx: ImageCanvas
  /** The same surface, to lay over the canvas. */
  source: CanvasImageSource
}

/** What painting the images needs of the canvas around them. */
export interface ImageSurface {
  /** The canvas's size in pixels, to cut a translucent mesh's layer to what is in view. */
  size: { width: number; height: number }
  /**
   * A surface of a size, emptied.
   * @param width - its width in pixels
   * @param height - its height in pixels
   * @returns the surface
   */
  layer: (width: number, height: number) => ImageLayer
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
  /** The mesh that carries the file onto the screen when one affine map cannot (EHA-699); `null` for a flat image. */
  mesh: ScreenMesh | null
  /** The four corners on screen, where the selected image is grabbed to reshape it (EHA-699); `null` when not selected. */
  handles: readonly (readonly [number, number])[] | null
  /** The outline on screen, to frame the image selected; `null` for an image not selected. */
  frame: readonly (readonly [number, number])[] | null
}

/** How the selected image's frame is drawn. */
export interface FrameStyle {
  /** The colour of its line. */
  stroke: string
  /** Its width, in screen pixels. */
  width: number
}

/** Half the side of a handle, in screen pixels: wide enough to be found on a busy plate (the dev, 2026-12-11). */
const HANDLE_HALF = 5

/** The width of the frame's line and of a handle's outline, in screen pixels: a hairline is lost over a map. */
const FRAME_LINE = 2

/**
 * The handles of the image selected: an open square on each corner and the middle of each side, in the frame's own ink and as thick as its line, so they read as one.
 * @param ctx - the context to paint on, its stroke already set
 * @param handles - the handles on screen
 */
function paintHandles(ctx: ImageCanvas, handles: readonly (readonly [number, number])[]): void {
  for (const [x, y] of handles) {
    ctx.beginPath()
    ctx.moveTo(x - HANDLE_HALF, y - HANDLE_HALF)
    ctx.lineTo(x + HANDLE_HALF, y - HANDLE_HALF)
    ctx.lineTo(x + HANDLE_HALF, y + HANDLE_HALF)
    ctx.lineTo(x - HANDLE_HALF, y + HANDLE_HALF)
    ctx.closePath()
    ctx.stroke()
  }
}

/** How far each triangle of a mesh is grown beyond its cell, in pixels, to hide the seam between two. */
const SEAM = 0.6

/**
 * Paint a mesh's triangles, each its own clip and affine map — the file's pixels carried onto the mesh's points.
 * @param ctx - the context to paint on
 * @param image - the file's decoded pixels
 * @param natural - the file's size
 * @param mesh - the grid of points the file is carried onto, in the context's pixels
 * @param offset - what to take from the points, when painting on a layer that starts inside them
 */
export function paintMesh(
  ctx: ImageCanvas,
  image: CanvasImageSource,
  natural: ImageSize,
  mesh: ScreenMesh,
  offset: readonly [number, number]
): void {
  for (const { source, target } of meshTriangles(mesh, natural)) {
    const moved = target.map(
      ([x, y]) => [x - offset[0], y - offset[1]] as const
    ) as unknown as typeof target
    const affine = triangleAffine(source, moved)
    if (affine === null) continue
    const [first, ...rest] = grownTriangle(moved, SEAM)
    ctx.save()
    ctx.beginPath()
    ctx.moveTo(first[0], first[1])
    for (const [x, y] of rest) ctx.lineTo(x, y)
    ctx.closePath()
    ctx.clip()
    ctx.setTransform(...affine)
    ctx.drawImage(image, 0, 0, natural.width, natural.height)
    ctx.restore()
  }
}

/**
 * Paint the triangles of a meshed image on screen.
 * @param ctx - the context to paint on
 * @param item - the image
 * @param offset - what to take from the screen coordinates, when painting on a layer that starts inside the screen
 */
function paintTriangles(
  ctx: ImageCanvas,
  item: ImageOnScreen & { mesh: ScreenMesh },
  offset: readonly [number, number]
): void {
  paintMesh(ctx, item.image, item.natural, item.mesh, offset)
}

/**
 * Lay a meshed image. Opaque, its triangles go straight on the canvas; translucent, they go first on a layer at full
 * strength — so the hair of overlap that hides the seams is not laid twice — and the layer goes over at the image's
 * opacity.
 * @param ctx - the context to paint on
 * @param item - the image
 * @param surface - the canvas's size and its layers
 */
function paintMeshed(
  ctx: ImageCanvas,
  item: ImageOnScreen & { mesh: ScreenMesh },
  surface: ImageSurface
): void {
  if (item.alpha >= 1) {
    paintTriangles(ctx, item, [0, 0])
    return
  }
  const box = visibleBox(item.mesh, surface.size)
  if (box === null) return
  const layer = surface.layer(box.width, box.height)
  layer.ctx.globalAlpha = 1
  paintTriangles(layer.ctx, item, [box.x, box.y])
  ctx.save()
  ctx.setTransform(1, 0, 0, 1, 0, 0)
  ctx.globalAlpha = item.alpha
  ctx.drawImage(layer.source, box.x, box.y, box.width, box.height)
  ctx.restore()
}

/**
 * Lay the images, back to front, each under its own transform and opacity; the selected one is then outlined, at full
 * strength, over them all. The context's state is saved and restored around each one, so what follows is drawn as before.
 * @param ctx - the context to draw into
 * @param images - the images, back to front
 * @param frame - how the selected image's frame is drawn
 * @param surface - the canvas's size and the layers a translucent mesh is painted on
 * @returns nothing
 */
export function paintImages(
  ctx: ImageCanvas,
  images: readonly ImageOnScreen[],
  frame: FrameStyle,
  surface: ImageSurface
): void {
  for (const item of images) {
    if (item.mesh !== null) {
      paintMeshed(ctx, { ...item, mesh: item.mesh }, surface)
      continue
    }
    ctx.save()
    ctx.setTransform(...item.affine)
    ctx.globalAlpha = item.alpha
    ctx.drawImage(item.image, 0, 0, item.natural.width, item.natural.height)
    ctx.restore()
  }
  const framed = images.filter(({ frame: corners }) => corners !== null)
  if (framed.length === 0) return
  ctx.save()
  ctx.strokeStyle = frame.stroke
  ctx.lineWidth = Math.max(frame.width, FRAME_LINE)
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
  paintHandles(
    ctx,
    framed.flatMap((item) => item.handles ?? [])
  )
  ctx.restore()
}
