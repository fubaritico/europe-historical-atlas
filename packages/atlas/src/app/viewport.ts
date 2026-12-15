/**
 * The window onto the map: renderer, scene, camera, navigation, and the viewpoint that survives a reload.
 *
 * Grouped because they are one thing in practice — nothing here is useful without the others, they are
 * created in one order and torn down in the reverse one, and every one of them has to be told when the
 * window is resized. Holding them separately in the composition root is what made that root grow.
 */

import { Color, PerspectiveCamera, Scene, WebGLRenderer } from 'three'

import { fitCameraToWindow } from '../camera/aspectZoom'
import { createSessionStorageMapCameraStore } from '../controls/mapCameraStore'
import { createMapControls } from '../controls/mapControls'
import { createDebugRect } from '../scene/debugRect'
import { extentRect } from '../tunables/devState'
import { DEFAULT_CAMERA_TUNING } from '../tunables/params'
import { prefersReducedMotion } from '../utils/motion'

import { createGpuUpload } from './gpuUpload'
import { tileUpload } from './tileUpload'

import type { UploadRenderer } from './gpuUpload'
import type { TileCopyRenderer } from './tileUpload'
import type { MapControls } from '../controls/mapControls'
import type { TileUpload } from '../scene/political/imageTiles/tileCache'
import type { DevState } from '../tunables/devState'
import type { Object3D } from 'three'

/** The parchment the map is drawn on, and the page behind the loading screen. */
export const PARCHMENT = '#efe6d2'

/** How far the camera can see. Beyond this the map is behind you, not far away. */
const FAR_PLANE = 300

/** Inertia time constant under reduced motion: near zero, so pan and zoom stop dead. */
const REDUCED_MOTION_TAU = 0.02

/** How close to the window edge the pointer starts scrolling the map, in CSS pixels. */
const EDGE_SCROLL_MARGIN = 24

/**
 * The slice of a `WebGLRenderer` this module touches — narrow enough for a test to stand one up.
 *
 * Declared rather than depended on whole, for the same reason as `ComputeWorkerHandle`: a real
 * renderer needs a WebGL context, which no test environment has, and a module that constructs one
 * unconditionally cannot be exercised at all. A real `WebGLRenderer` satisfies this shape, which is the
 * direction that matters.
 */
export interface RendererHandle extends UploadRenderer, TileCopyRenderer {
  /** The canvas the renderer draws into, and the element pointer events are read from. */
  readonly domElement: HTMLElement
  /**
   * Set the device pixel ratio.
   * @param ratio - the ratio
   */
  setPixelRatio(ratio: number): void
  /**
   * Match the drawing buffer to a size in CSS pixels.
   * @param width - the width
   * @param height - the height
   */
  setSize(width: number, height: number): void
  /** Whether a render clears the buffers first: off for the overlay's pass, drawn on the map. */
  autoClear: boolean
  /** Clear the depth buffer: the overlay's pass is then drawn over everything the map drew. */
  clearDepth(): void
  /** Free the GPU resources. */
  dispose(): void
}

/** What a viewport may have swapped out. */
export interface ViewportOptions {
  /**
   * How the renderer is made. Defaults to a real `WebGLRenderer`.
   * @param canvas - the canvas to render into
   * @returns the renderer
   */
  createRenderer?: (canvas: HTMLCanvasElement) => RendererHandle
}

/** A mounted viewport. */
export interface Viewport {
  /** The scene every layer is added to. */
  readonly scene: Scene
  /**
   * The scene drawn after the map, over it whole — its depth cleared, its own lights: what stands above every layer,
   * the territory's banner (ATLAS-611, the dev, 2026-12-01: it was drawn under the names, the borders and the cities,
   * and dark under the icons' lights).
   */
  readonly overlay: Scene
  /** The camera, whose `fov` the dev panel tunes live. */
  readonly camera: PerspectiveCamera
  /** Map navigation — arrow pan, wheel zoom, yaw locked north. */
  readonly controls: MapControls
  /** The page's canvas the map is drawn on, as it was handed in. */
  readonly canvas: HTMLCanvasElement
  /**
   * Re-derive the camera's pannable range from the live extent.
   * @returns nothing
   */
  applyExtent(): void
  /**
   * Show or hide the extent and frustum-footprint overlays.
   * @param visible - whether to draw them
   * @returns nothing
   */
  setFrustumDebug(visible: boolean): void
  /**
   * Update the debug overlays for the current frame. Cheap no-op while they are hidden.
   * @returns nothing
   */
  frame(): void
  /**
   * Match the drawing buffer and the projection to the window.
   * @returns nothing
   */
  resize(): void
  /**
   * Draw one frame.
   * @returns nothing
   */
  render(): void
  /**
   * Send objects off every scene to the GPU unseen, drawn once into a target of one pixel (`gpuUpload`, ATLAS-396).
   * @param objects - the objects, a map set aside
   * @returns nothing
   */
  uploadUnseen: (objects: readonly Object3D[]) => void
  /** How an image tile is sent to its layer of the tiles' texture, as the browser decoded it (`tileUpload`). */
  uploadTile: TileUpload
  /**
   * Persist the current viewpoint, so a reload comes back to it with no transition.
   * @returns nothing
   */
  saveCamera(): void
  /** Tear everything down and free the GPU resources. */
  dispose(): void
}

/**
 * A real renderer, antialiased. The cap at two device pixels per CSS pixel is `createRenderTarget`'s, so it
 * holds for an injected renderer too.
 * @param canvas - the canvas to render into
 * @returns the renderer
 */
function defaultRenderer(canvas: HTMLCanvasElement): RendererHandle {
  return new WebGLRenderer({ canvas, antialias: true })
}

/**
 * The three things three.js needs before anything can be drawn.
 * @param canvas - the canvas to render into
 * @param fov - the camera's vertical field of view in degrees
 * @param createRenderer - how the renderer is made
 * @returns the renderer, the scene and the camera
 */
export function createRenderTarget(
  canvas: HTMLCanvasElement,
  fov: number,
  createRenderer: (canvas: HTMLCanvasElement) => RendererHandle = defaultRenderer
): { renderer: RendererHandle; scene: Scene; camera: PerspectiveCamera } {
  // The renderer, sized to the window; the pixel ratio is capped at 2 to bound the buffer's size.
  const renderer = createRenderer(canvas)
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
  renderer.setSize(window.innerWidth, window.innerHeight)

  const scene = new Scene()
  scene.background = new Color(PARCHMENT)
  // No lights: the relief is unlit with its hillshade baked into the texture, and every overlay is a
  // line. Adding one would flatten the painted look rather than improve it.

  const camera = new PerspectiveCamera(fov, window.innerWidth / window.innerHeight, 0.1, FAR_PLANE)
  // Never wider than the widest view: past it the horizontal field is held, the vertical one narrowed.
  fitCameraToWindow(camera, window.innerWidth, window.innerHeight)
  return { renderer, scene, camera }
}

/**
 * Build the map navigation and put the camera back where the reader left it.
 *
 * Restored BEFORE the first render, or the reader watches the camera fly from the default to their own
 * viewpoint — which is precisely the transition this exists to remove.
 * @param camera - the camera to drive
 * @param domElement - the element pointer and wheel events are read from
 * @param dev - the live tunables the controls read
 * @returns the controls and a call that persists the current viewpoint
 */
export function createNavigation(
  camera: PerspectiveCamera,
  domElement: HTMLElement,
  dev: DevState
): { controls: MapControls; saveCamera: () => void } {
  // The navigation, built from the default camera tuning and the live extent.
  const reduceMotion = prefersReducedMotion()
  const controls = createMapControls(camera, domElement, {
    ...DEFAULT_CAMERA_TUNING,
    extent: extentRect(dev.extent),
    // Honour prefers-reduced-motion by collapsing the inertia rather than disabling the controls:
    // the map still pans and zooms, it simply stops the instant the input does.
    smoothingTau: reduceMotion ? REDUCED_MOTION_TAU : DEFAULT_CAMERA_TUNING.smoothingTau,
    // The same, for the flight: a zero duration arrives at once, so the reader still lands where they
    // asked to land. The arc is the part that goes — and a full pull-out and dive is precisely the
    // motion this setting exists to remove.
    flyDurationMs: reduceMotion ? 0 : DEFAULT_CAMERA_TUNING.flyDurationMs,
    initialZoom: 0,
    edgeScrollMargin: EDGE_SCROLL_MARGIN,
  })

  // Put back the viewpoint saved in sessionStorage, if a previous page left one.
  const store = createSessionStorageMapCameraStore()
  const persisted = store.load()
  if (persisted) controls.setState(persisted)

  return {
    controls,
    saveCamera: (): void => {
      store.save(controls.getState())
    },
  }
}

/**
 * The extent (red) and the live frustum footprint on the ground (blue), toggled from the panel.
 * @param scene - the scene they are drawn in
 * @param controls - the navigation whose extent and footprint they show
 * @returns their switch, their update for a frame, and their teardown
 */
function createFrustumOverlays(
  scene: Scene,
  controls: Pick<MapControls, 'getExtent' | 'getFootprint'>
): { setVisible: (visible: boolean) => void; update: () => void; dispose: () => void } {
  const extent = createDebugRect('#c0392b')
  const footprint = createDebugRect('#2980b9')
  scene.add(extent.object, footprint.object)
  return {
    setVisible(visible) {
      extent.setVisible(visible)
      footprint.setVisible(visible)
    },
    update() {
      extent.update(controls.getExtent(), 0.05)
      footprint.update(controls.getFootprint(), 0.05)
    },
    dispose() {
      extent.dispose()
      footprint.dispose()
    },
  }
}

/**
 * Draw a scene over what the renderer already drew: the depth cleared, the colour kept. Skipped when it holds nothing.
 * @param renderer - the renderer
 * @param overlay - the scene drawn over
 * @param camera - the camera
 */
export function drawOver(
  renderer: Pick<RendererHandle, 'autoClear' | 'clearDepth' | 'render'>,
  overlay: Scene,
  camera: PerspectiveCamera
): void {
  if (!overlay.children.some((child) => child.visible)) return
  renderer.autoClear = false
  renderer.clearDepth()
  renderer.render(overlay, camera)
  renderer.autoClear = true
}

/**
 * Build the viewport and restore the persisted viewpoint before the first frame.
 * @param canvas - the canvas to render into
 * @param dev - the live tunables the camera reads
 * @param options - collaborators to swap out; the renderer has a working default
 * @returns the viewport
 */
export function createViewport(
  canvas: HTMLCanvasElement,
  dev: DevState,
  options: ViewportOptions = {}
): Viewport {
  // The renderer, scene and camera, then the navigation, saving the viewpoint as the page unloads.
  const { renderer, scene, camera } = createRenderTarget(
    canvas,
    dev.framing.fov,
    options.createRenderer
  )
  const { controls, saveCamera } = createNavigation(camera, renderer.domElement, dev)
  window.addEventListener('beforeunload', saveCamera)

  const overlays = createFrustumOverlays(scene, controls)
  const unseen = createGpuUpload(renderer, camera)
  const overlay = new Scene()

  return {
    scene,
    overlay,
    camera,
    controls,
    canvas,
    applyExtent(): void {
      controls.setExtent(extentRect(dev.extent))
    },
    setFrustumDebug: overlays.setVisible,
    frame(): void {
      if (dev.debug.showFrustum) overlays.update()
    },
    resize(): void {
      fitCameraToWindow(camera, window.innerWidth, window.innerHeight)
      renderer.setSize(window.innerWidth, window.innerHeight)
    },
    render(): void {
      renderer.render(scene, camera)
      drawOver(renderer, overlay, camera)
    },
    uploadUnseen: unseen.upload,
    uploadTile: tileUpload(renderer),
    saveCamera,
    dispose(): void {
      saveCamera() // capture the exact current viewpoint before anything is taken apart
      window.removeEventListener('beforeunload', saveCamera)
      controls.dispose()
      overlays.dispose()
      unseen.dispose()
      renderer.dispose()
    },
  }
}
