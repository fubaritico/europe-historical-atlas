// @vitest-environment jsdom
import { PerspectiveCamera } from 'three'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { createMapControls } from './mapControls'

import type { MapControlsOptions } from './controlsState'
import type { MapControls } from './mapControls'

// ATLAS-649, the dev, 2026-12-06: two fingers zoom the map, not the page; one finger still drags it.

/**
 * The controls' tuning for the test: a run from 10 to 2, no inertia to wait for.
 * @returns the options
 */
function options(): MapControlsOptions {
  return {
    extent: { minX: -60, maxX: 60, minZ: -60, maxZ: 60 },
    minDistance: 2,
    maxDistance: 10,
    minPitchDeg: 45,
    maxPitchDeg: 70,
    panSpeed: 8,
    zoomSpeed: 0.1,
    smoothingTau: 0.12,
    initialZoom: 0.25,
    enableDrag: true,
    enableEdgeScroll: false,
    edgeScrollMargin: 24,
    edgeScrollSpeed: 10,
    flyDurationMs: 0,
    flyFocusZoom: 1,
    flyArcZoom: 0,
  }
}

const created: MapControls[] = []

/**
 * Controls on a fresh element.
 * @param over - the options that differ from {@link options}
 * @returns the element and the controls
 */
function setup(over: Partial<MapControlsOptions> = {}): {
  dom: HTMLElement
  controls: MapControls
} {
  const dom = document.createElement('div')
  document.body.append(dom)
  const controls = createMapControls(
    new PerspectiveCamera(50, 1, 0.1, 300),
    dom,
    { ...options(), ...over },
    new EventTarget()
  )
  created.push(controls)
  return { dom, controls }
}

/**
 * A pointer event of a finger, or of a mouse, with its place — jsdom drops the coordinates otherwise.
 * @param type - the event's name
 * @param id - the pointer's id
 * @param x - its `clientX`
 * @param y - its `clientY`
 * @param pointerType - `touch` for a finger
 * @returns the event
 */
function finger(type: string, id: number, x: number, y: number, pointerType = 'touch'): MouseEvent {
  const e = new MouseEvent(type, { button: 0, cancelable: true, bubbles: true })
  for (const [key, value] of Object.entries({ clientX: x, clientY: y, pointerId: id, pointerType }))
    Object.defineProperty(e, key, { value })
  return e
}

afterEach(() => {
  while (created.length > 0) created.pop()?.dispose()
  document.body.innerHTML = ''
})

const run = (init: WheelEventInit): number => {
  const { dom, controls } = setup()
  dom.dispatchEvent(new WheelEvent('wheel', { cancelable: true, ...init }))
  for (let i = 0; i < 120; i++) controls.update(1 / 60)
  return controls.zoom - options().initialZoom
}

describe('the pinch on the map', () => {
  describe('happy path', () => {
    it('zooms in when two fingers spread, and out when they close', () => {
      const { dom, controls } = setup()
      const z0 = controls.zoom
      dom.dispatchEvent(finger('pointerdown', 1, 100, 100))
      dom.dispatchEvent(finger('pointerdown', 2, 140, 100))
      window.dispatchEvent(finger('pointermove', 2, 180, 100))
      const zIn = controls.zoom
      window.dispatchEvent(finger('pointermove', 2, 120, 100))
      expect([zIn > z0, controls.zoom < zIn]).toEqual([true, true])
    })

    it('keeps the page from scrolling or zooming for a finger on the map, and gives it back', () => {
      const { dom, controls } = setup()
      expect(dom.style.touchAction).toBe('none')
      controls.dispose()
      expect(dom.style.touchAction).toBe('')
    })
  })

  describe('variants', () => {
    // The dev: « j'appuie avec le doigt, je bouge le doigt, ça bouge la carte » — kept as it was.
    it('drags the map with one finger, as before', () => {
      const { dom, controls } = setup()
      const x0 = controls.target.x
      dom.dispatchEvent(finger('pointerdown', 1, 100, 100))
      window.dispatchEvent(finger('pointermove', 1, 60, 100))
      window.dispatchEvent(finger('pointerup', 1, 60, 100))
      expect(controls.target.x).toBeGreaterThan(x0)
    })

    // Mutation: a drag that follows « the » pointer would jump to the second finger.
    it('does not jump when one of two fingers lifts: the other drags on from where it is', () => {
      const { dom, controls } = setup()
      dom.dispatchEvent(finger('pointerdown', 1, 100, 100))
      dom.dispatchEvent(finger('pointerdown', 2, 300, 100))
      window.dispatchEvent(finger('pointerup', 2, 300, 100))
      const x = controls.target.x
      window.dispatchEvent(finger('pointermove', 1, 100, 100))
      expect(controls.target.x).toBe(x)
      window.dispatchEvent(finger('pointermove', 1, 90, 100))
      expect(controls.target.x).toBeGreaterThan(x)
    })

    it('ends a two-finger gesture as a drag, never a click', () => {
      const { dom, controls } = setup()
      dom.dispatchEvent(finger('pointerdown', 1, 100, 100))
      dom.dispatchEvent(finger('pointerdown', 2, 102, 100))
      window.dispatchEvent(finger('pointerup', 2, 102, 100))
      window.dispatchEvent(finger('pointerup', 1, 100, 100))
      expect(controls.pointerDragged).toBe(true)
    })

    it('leaves the mouse’s press alone: a mouse is never a pinch', () => {
      const { dom, controls } = setup()
      const z0 = controls.zoom
      dom.dispatchEvent(finger('pointerdown', 1, 100, 100, 'mouse'))
      dom.dispatchEvent(finger('pointerdown', 2, 140, 100, 'mouse'))
      window.dispatchEvent(finger('pointermove', 2, 200, 100, 'mouse'))
      expect(controls.zoom).toBe(z0)
    })

    it('zooms on Safari’s trackpad pinch, and keeps it from the page', () => {
      const { dom, controls } = setup()
      const z0 = controls.zoom
      const start = new Event('gesturestart', { cancelable: true })
      const change = Object.assign(new Event('gesturechange', { cancelable: true }), {
        scale: 1.5,
        clientX: 0,
        clientY: 0,
      })
      dom.dispatchEvent(start)
      dom.dispatchEvent(change)
      expect([start.defaultPrevented, change.defaultPrevented, controls.zoom > z0]).toEqual([
        true,
        true,
        true,
      ])
    })

    // Review QUAL-001: a map that does not drag does not start dragging when a finger of a pinch lifts.
    it('leaves a map that does not drag still when one of two fingers lifts', () => {
      const { dom, controls } = setup({ enableDrag: false })
      dom.dispatchEvent(finger('pointerdown', 1, 100, 100))
      dom.dispatchEvent(finger('pointerdown', 2, 300, 100))
      window.dispatchEvent(finger('pointerup', 2, 300, 100))
      const x = controls.target.x
      window.dispatchEvent(finger('pointermove', 1, 40, 100))
      expect(controls.target.x).toBe(x)
    })

    it('ends a finger the browser takes back as a lift', () => {
      const { dom, controls } = setup()
      dom.dispatchEvent(finger('pointerdown', 1, 100, 100))
      dom.dispatchEvent(finger('pointerdown', 2, 140, 100))
      window.dispatchEvent(finger('pointercancel', 2, 140, 100))
      const z = controls.zoom
      dom.dispatchEvent(finger('pointerdown', 3, 100, 300))
      window.dispatchEvent(finger('pointermove', 3, 100, 200))
      // Fingers 1 and 3 pinch now: had 2 stayed counted, the pinch would read 1 and 2.
      expect(controls.zoom).toBeLessThan(z)
    })

    // Review QUAL-004: a third finger lifted leaves the two others pinching, with no jump.
    it('pinches on with two fingers when a third lifts', () => {
      const { dom, controls } = setup()
      dom.dispatchEvent(finger('pointerdown', 1, 100, 100))
      dom.dispatchEvent(finger('pointerdown', 2, 140, 100))
      dom.dispatchEvent(finger('pointerdown', 3, 300, 300))
      window.dispatchEvent(finger('pointerup', 3, 300, 300))
      const z = controls.zoom
      window.dispatchEvent(finger('pointermove', 2, 140, 100))
      expect(controls.zoom).toBe(z)
      window.dispatchEvent(finger('pointermove', 2, 180, 100))
      expect(controls.zoom).toBeGreaterThan(z)
    })

    it('carries the map without scaling when two fingers touch one point', () => {
      const { dom, controls } = setup()
      dom.dispatchEvent(finger('pointerdown', 1, 100, 100))
      dom.dispatchEvent(finger('pointerdown', 2, 100, 100))
      const z = controls.zoom
      window.dispatchEvent(finger('pointermove', 2, 140, 100))
      // The spread was nought: this move only measures it.
      expect(controls.zoom).toBe(z)
    })

    // Review QUAL-005: Firefox counts a mouse's ctrl-wheel in lines; three lines are a notch, not a hair.
    it('reads a ctrl-wheel in lines as the same pixels as the plain wheel', () => {
      const lines = setup()
      const pixels = setup()
      lines.dom.dispatchEvent(
        new WheelEvent('wheel', { deltaY: -1, deltaMode: 1, ctrlKey: true, cancelable: true })
      )
      pixels.dom.dispatchEvent(
        new WheelEvent('wheel', { deltaY: -100 / 3, ctrlKey: true, cancelable: true })
      )
      expect(lines.controls.zoom).toBeCloseTo(pixels.controls.zoom)
      expect(lines.controls.zoom).toBeGreaterThan(options().initialZoom)
    })
  })

  describe('the wheel on the map', () => {
    // Review QUAL-003: the listener zooms by the distance, not one step an event.
    it('zooms twice as far for twice the distance, and reads lines as pixels', () => {
      const notch = run({ deltaY: -40 })
      expect(run({ deltaY: -80 })).toBeCloseTo(notch * 2, 3)
      expect(run({ deltaY: -1.2, deltaMode: 1 })).toBeCloseTo(notch, 3)
    })
  })

  describe('managed errors', () => {
    it('ignores, said, a Safari pinch of no scale', () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
      const { dom, controls } = setup()
      const z0 = controls.zoom
      dom.dispatchEvent(
        Object.assign(new Event('gesturechange'), { scale: 0, clientX: 0, clientY: 0 })
      )
      expect([controls.zoom, warn.mock.calls.length]).toEqual([z0, 1])
      warn.mockRestore()
    })
  })

  // L4: N/A — the browser's events carry numbers.

  describe('edge cases', () => {
    // Safari sends its own gesture for two fingers on a phone too: one pinch, not two.
    it('zooms once for two fingers on a phone, the gesture Safari adds left aside', () => {
      const { dom, controls } = setup()
      dom.dispatchEvent(finger('pointerdown', 1, 100, 100))
      dom.dispatchEvent(finger('pointerdown', 2, 140, 100))
      const z = controls.zoom
      dom.dispatchEvent(
        Object.assign(new Event('gesturechange'), { scale: 2, clientX: 0, clientY: 0 })
      )
      expect(controls.zoom).toBe(z)
    })

    it('forgets the fingers when the window loses the focus', () => {
      const { dom, controls } = setup()
      dom.dispatchEvent(finger('pointerdown', 1, 100, 100))
      window.dispatchEvent(new Event('blur'))
      const z = controls.zoom
      dom.dispatchEvent(finger('pointerdown', 2, 140, 100))
      window.dispatchEvent(finger('pointermove', 2, 200, 100))
      expect(controls.zoom).toBe(z)
    })
  })
})
