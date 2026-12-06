// @vitest-environment jsdom
import { PerspectiveCamera, Vector3 } from 'three'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { pixelsPerWorldUnit } from '../scene/screenScale'

import { startFrameLoop } from './frameLoop'

import type { Viewport } from './viewport'
import type { MapLayers } from '../scene/layers/mapLayers'

/**
 * A view whose camera stands `distance` above its target, and layers that record each frame.
 * @param distance - from the camera to the target
 * @returns the view, the layers and what `frame` was called with
 */
function harness(distance: number): {
  view: Viewport
  layers: MapLayers
  frames: [number, number][]
} {
  const camera = new PerspectiveCamera(40, 1, 0.01, 100)
  camera.position.set(0.5, distance, 3)
  const frames: [number, number][] = []
  const view = {
    camera,
    controls: { update: vi.fn(), zoom: 0.3, target: new Vector3(0, 0, 0) },
    frame: vi.fn(),
    render: vi.fn(),
  } as unknown as Viewport
  const layers = {
    frame: (zoom: number, pixelsPerUnit: number) => frames.push([zoom, pixelsPerUnit]),
    faceCamera: vi.fn(),
    isAnimating: () => false,
  } as unknown as MapLayers
  return { view, layers, frames }
}

/** A gate that always draws. */
const ALWAYS = { shouldDraw: () => true }

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('startFrameLoop', () => {
  it('hands the layers the zoom and the screen pixels per world unit where the camera looks', () => {
    vi.stubGlobal('requestAnimationFrame', () => 1)
    vi.stubGlobal('cancelAnimationFrame', vi.fn())
    const { view, layers, frames } = harness(2)

    const stop = startFrameLoop(view, layers, { update: vi.fn() }, ALWAYS)
    stop()

    expect(frames).toEqual([
      [0.3, pixelsPerWorldUnit(new Vector3(0.5, 2, 3).length(), 40, window.innerHeight)],
    ])
  })

  it('hands the layers the camera’s orientation, to turn the icons to it', () => {
    vi.stubGlobal('requestAnimationFrame', () => 1)
    vi.stubGlobal('cancelAnimationFrame', vi.fn())
    const { view, layers } = harness(2)

    startFrameLoop(view, layers, { update: vi.fn() }, ALWAYS)()

    expect(layers.faceCamera).toHaveBeenCalledWith(view.camera, expect.any(Number))
  })

  it('stops by cancelling the frame it asked for', () => {
    vi.stubGlobal('requestAnimationFrame', () => 7)
    const cancel = vi.fn()
    vi.stubGlobal('cancelAnimationFrame', cancel)
    const { view, layers } = harness(1)

    startFrameLoop(view, layers, { update: vi.fn() }, ALWAYS)()

    expect(cancel).toHaveBeenCalledWith(7)
  })

  // ATLAS-304: the map is drawn when the gate says so, never at every refresh.
  it('draws nothing, and counts no frame, when the gate says the map is still', () => {
    vi.stubGlobal('requestAnimationFrame', () => 1)
    vi.stubGlobal('cancelAnimationFrame', vi.fn())
    const { view, layers, frames } = harness(2)
    const stats = { update: vi.fn() }

    startFrameLoop(view, layers, stats, { shouldDraw: () => false })()

    expect([frames.length, (view.render as ReturnType<typeof vi.fn>).mock.calls.length]).toEqual([
      0, 0,
    ])
    expect(stats.update).not.toHaveBeenCalled()
  })

  it('tells the gate the camera moved only when it did, and whether the map animates', () => {
    const ticks: (() => void)[] = []
    vi.stubGlobal('requestAnimationFrame', (tick: () => void) => ticks.push(tick))
    vi.stubGlobal('cancelAnimationFrame', vi.fn())
    const { view, layers } = harness(2)
    const asked: [boolean, boolean][] = []
    const stop = startFrameLoop(
      view,
      layers,
      { update: vi.fn() },
      {
        shouldDraw: (moved, animating) => asked.push([moved, animating]) > 0,
      }
    )
    ticks.at(-1)?.()
    view.camera.position.x += 1
    ticks.at(-1)?.()
    stop()
    // The first frame finds a camera never seen; the second the same one; the third a camera moved.
    expect(asked).toEqual([
      [true, false],
      [false, false],
      [true, false],
    ])
  })
})
