import { paintMesh } from './imagePainter'

import type { ImageCanvas } from './imagePainter'
import type { BakeFrame } from '@europe-historical-atlas/core/editor/imageBake'
import type { ImageSize } from '@europe-historical-atlas/core/editor/imageGeometry'

/**
 * The part of a canvas the bake paints on and reads from.
 */
export interface BakeCanvas {
  /** Its width, in pixels. */
  width: number
  /** Its height, in pixels. */
  height: number
  /**
   * Its 2D context.
   * @param kind - `2d`
   * @returns the context, or `null` when the page cannot make one
   */
  getContext: (kind: '2d') => ImageCanvas | null
  /**
   * Its pixels as a file.
   * @param done - called with the file, or `null` when it could not be made
   * @param type - the file's type
   */
  toBlob: (done: (file: Blob | null) => void, type: string) => void
}

/**
 * Paint a bent picture into a new file (CARTO-702): the old file's pixels carried onto the frame's mesh, on a transparent
 * canvas of the new file's size, then written as a PNG. The painting is the screen's own (`paintMesh`), so what is baked is
 * what was seen.
 * @param source - the old file's decoded pixels
 * @param natural - the old file's size
 * @param frame - the new file's size and the mesh the old one is carried onto
 * @param makeCanvas - how a canvas is made, the page's own by default
 * @returns the new file
 * @throws when the page cannot make a 2D canvas or write the file
 */
export async function renderBake(
  source: CanvasImageSource,
  natural: ImageSize,
  frame: BakeFrame,
  makeCanvas: () => BakeCanvas = () => document.createElement('canvas')
): Promise<Blob> {
  const canvas = makeCanvas()
  canvas.width = frame.size.width
  canvas.height = frame.size.height
  const ctx = canvas.getContext('2d')
  if (ctx === null) throw new Error('[Cartographer] the page cannot make a 2D canvas to bake on.')
  paintMesh(ctx, source, natural, frame.mesh, [0, 0])
  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((file) => {
      if (file === null) reject(new Error('[Cartographer] the baked picture could not be written.'))
      else resolve(file)
    }, 'image/png')
  })
}
