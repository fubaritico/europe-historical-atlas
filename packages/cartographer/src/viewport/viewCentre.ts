import { screenToBackdrop } from './viewport'

import type { PixelSize, Viewport } from './viewport'

/**
 * The middle of the screen, in backdrop pixels — where a new reference image is laid (CARTO-697).
 * @param viewport - the view
 * @param size - the canvas, in device pixels
 * @returns the point, or `null` while the canvas has no size or the view is not framed yet
 */
export function viewCentre(viewport: Viewport, size: PixelSize): [number, number] | null {
  if (size.width <= 0 || size.height <= 0 || viewport.scale <= 0) return null
  return screenToBackdrop(viewport, [size.width / 2, size.height / 2])
}
