/**
 * The render loop: one thing with a lifecycle, rather than a timer, a handle and a closure held apart.
 *
 * **It draws only when the gate says so** (ATLAS-304, R3, `renderGate.ts`): the controls are stepped at every refresh —
 * a few arithmetic operations — and the map is drawn when the camera moved, while something animates, or for a moment
 * after a change. Still, the map costs the graphics card nothing but a heartbeat.
 *
 * The order inside it is not arbitrary. The controls move the camera first, then the overlays are
 * brought up to the zoom that resulted — a layer scaled from last frame's zoom lags the terrain by one
 * frame, which reads as the border lines swimming over the relief while the camera moves.
 */

import { Matrix4, Timer } from 'three'

import { pixelsPerWorldUnit } from '../scene/screenScale'

import type { Redraw } from './redraw'
import type { Viewport } from './viewport'
import type { MapLayers } from '../scene/layers/mapLayers'

/** The slice of the stats overlay the loop drives. */
export interface FrameStats {
  /**
   * Record that a frame has been drawn.
   * @returns nothing
   */
  update: () => void
}

/**
 * Whether the camera stands elsewhere than when last seen, its pose and its lens — and remember it.
 * @param camera - the camera, its world and projection matrices up to date
 * @param seen - the matrices last seen, updated in place
 * @param seen.world - its world matrix
 * @param seen.projection - its projection matrix
 * @returns `true` when either changed
 */
function cameraMoved(
  camera: Viewport['camera'],
  seen: { world: Matrix4; projection: Matrix4 }
): boolean {
  camera.updateMatrixWorld()
  const moved =
    !seen.world.equals(camera.matrixWorld) || !seen.projection.equals(camera.projectionMatrix)
  if (moved) {
    seen.world.copy(camera.matrixWorld)
    seen.projection.copy(camera.projectionMatrix)
  }
  return moved
}

/**
 * Start drawing frames, and hand back the way to stop.
 * @param view - the camera, the scene and the renderer
 * @param layers - the overlays, brought up to date for each frame's zoom
 * @param stats - the frame counter
 * @param redraw - the gate that says when a frame is drawn
 * @returns a call that stops the loop; safe to call once
 */
export function startFrameLoop(
  view: Viewport,
  layers: MapLayers,
  stats: FrameStats,
  redraw: Pick<Redraw, 'shouldDraw'>
): () => void {
  const timer = new Timer()
  const seen = { world: new Matrix4(), projection: new Matrix4() }
  let handle = 0
  const tick = (): void => {
    // 1. Advance the clock, then let the controls move the camera by the time elapsed.
    timer.update()
    view.controls.update(timer.getDelta())
    const { camera, controls } = view
    // 2. Draw only when the gate asks: the camera moved, the map animates, or something changed a moment ago.
    if (redraw.shouldDraw(cameraMoved(camera, seen), layers.isAnimating(controls.zoom))) {
      // Bring the overlays up to the new zoom, and to how many pixels one world unit now covers.
      layers.frame(
        controls.zoom,
        pixelsPerWorldUnit(
          camera.position.distanceTo(controls.target),
          // The field as projected: past the widest view the camera is zoomed (`camera/aspectZoom`).
          camera.getEffectiveFOV(),
          window.innerHeight
        ),
        timer.getElapsed()
      )
      // Turn what faces the camera towards it, update the debug overlays, draw, count the frame.
      layers.faceCamera(camera, timer.getElapsed())
      view.frame()
      view.render()
      stats.update()
    }
    // 3. Ask for the next frame, keeping its handle so the loop can be stopped.
    handle = requestAnimationFrame(tick)
  }
  tick()
  return (): void => {
    cancelAnimationFrame(handle)
  }
}
