/**
 * What tells the render gate to draw (ATLAS-304, R3 — `renderGate.ts`): the reader's every input on the page, and every
 * change made to the map's layers, and every label drawn once its face is ready. **Every method of the layers redraws but the ones that only read or that the frame
 * itself calls** — an allow-list of the quiet ones, so a method added later redraws rather than silently not
 * (`rules/modular-architecture.md`, tripwire 5).
 */

import { createRenderGate } from './renderGate'

import type { MapLayers } from '../scene/layers/mapLayers'

/**
 * The layers' methods that change nothing on screen, that the frame loop calls itself, or the teardown — typed on the
 * layers' own names (review ARCH-002): a quiet method renamed fails to compile here rather than redraw at every frame.
 */
const QUIET_LAYER_METHODS: ReadonlySet<keyof MapLayers> = new Set<keyof MapLayers>([
  'frame',
  'faceCamera',
  'isAnimating',
  'pickTarget',
  'ground',
  'reliefHeights',
  'dispose',
])

/** The reader's inputs on the page — any of them may change what the map shows (a drag, a hover, the dev panel). */
export const REDRAW_INPUTS = [
  'pointerdown',
  'pointermove',
  'pointerup',
  'pointercancel',
  'wheel',
  'keydown',
  'keyup',
  'gesturechange',
  'resize',
  'focus',
] as const

/** Where the inputs are heard — the window, a stand-in in the tests. */
export interface InputTarget {
  /** Listen. */
  addEventListener: (type: string, listener: () => void, options?: AddEventListenerOptions) => void
  /** Stop listening. */
  removeEventListener: (type: string, listener: () => void) => void
}

/** The map's redraw: the gate, told of every change. */
export interface Redraw {
  /** Something changed that the camera does not show: draw for a moment. */
  invalidate: () => void
  /**
   * Whether to draw this frame.
   * @param cameraMoved - whether the camera moved since the last frame drawn
   * @param animating - whether the map animates on its own
   * @returns `true` to draw
   */
  shouldDraw: (cameraMoved: boolean, animating: boolean) => boolean
  /** Stop listening to the inputs. */
  dispose: () => void
}

/**
 * Build the redraw, listening to the reader's inputs.
 * @param inputs - where they are heard
 * @param seconds - the clock, in seconds
 * @returns the redraw
 */
export function createRedraw(inputs: InputTarget, seconds: () => number): Redraw {
  const gate = createRenderGate()
  const invalidate = (): void => {
    gate.invalidate(seconds())
  }
  for (const type of REDRAW_INPUTS) inputs.addEventListener(type, invalidate, { passive: true })
  return {
    invalidate,
    shouldDraw: (cameraMoved, animating) =>
      gate.shouldDraw({ now: seconds(), cameraMoved, animating }),
    dispose: () => {
      for (const type of REDRAW_INPUTS) inputs.removeEventListener(type, invalidate)
    },
  }
}

/**
 * The layers, each change to them telling the redraw — a rebuild, a year laid or shelved, a colour, the resolution.
 * @param layers - the map's layers
 * @param invalidate - what is told
 * @returns the same layers, every method but the quiet ones redrawing after it runs
 */
export function redrawingLayers(layers: MapLayers, invalidate: () => void): MapLayers {
  return new Proxy(layers, {
    get(target, key, receiver) {
      const value: unknown = Reflect.get(target, key, receiver)
      if (typeof value !== 'function' || QUIET_LAYER_METHODS.has(key as keyof MapLayers))
        return value
      return (...args: unknown[]): unknown => {
        const result: unknown = Reflect.apply(value, target, args)
        invalidate()
        return result
      }
    },
  })
}

/**
 * A drawer of labels that tells the redraw when each one is drawn (review ARCH-001): a city's or a sea's name is laid
 * once its face is ready, after the layer's call that asked for it — nothing else would say so before the heartbeat.
 * @param draw - the drawer
 * @param invalidate - what is told
 * @returns the same drawer, telling once each label is drawn
 */
export function redrawWhenDrawn<A extends unknown[], R>(
  draw: (...args: A) => Promise<R>,
  invalidate: () => void
): (...args: A) => Promise<R> {
  return (...args) =>
    draw(...args).then((label) => {
      // Told before the layer lays it, in the same turn of the page: the next frame finds it laid.
      invalidate()
      return label
    })
}
