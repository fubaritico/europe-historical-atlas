import type { PerspectiveCamera } from 'three'

/**
 * The widest view the atlas shows, width over height (the dev, 2026-12-03): past it, a window wider and lower — a page
 * squeezed to 1980 × 500, an ultra-wide curved screen (21:9, 32:9) — showed the sheet's edges, stretched the plane and
 * left the camera's stops with no place to hold. 16:9 and 16:10 are under it; at about 2.07 the dev's window showed no
 * edge.
 */
export const MAX_VIEW_ASPECT = 2

/**
 * The camera's zoom that holds the horizontal field of view at the widest view's: three.js's `PerspectiveCamera` keeps
 * its vertical `fov` and derives the horizontal one from the aspect, so past `maxAspect` it is narrowed by
 * `aspect / maxAspect` (`zoom` divides the projection on both axes, `updateProjectionMatrix`) — the same width of map,
 * less of it in height. `fov` itself is left alone: the dev panel and the saved view write it.
 * @param aspect - the window's width over its height
 * @param maxAspect - the widest view, {@link MAX_VIEW_ASPECT} in the atlas
 * @returns `1` up to the widest view, more past it
 */
export function zoomForAspect(aspect: number, maxAspect: number): number {
  return aspect > maxAspect ? aspect / maxAspect : 1
}

/**
 * Fits the camera to the window: its aspect, and the zoom that holds it at the widest view ({@link zoomForAspect}), its
 * projection updated — the one place the three are kept in step, at the map's creation and at each resize. `fov` is
 * never touched. Whatever reads the field the camera shows reads `camera.getEffectiveFOV()`, never `camera.fov`.
 * @param camera - the map's camera
 * @param width - the window's width
 * @param height - the window's height
 */
export function fitCameraToWindow(camera: PerspectiveCamera, width: number, height: number): void {
  camera.aspect = width / height
  camera.zoom = zoomForAspect(camera.aspect, MAX_VIEW_ASPECT)
  camera.updateProjectionMatrix()
}
