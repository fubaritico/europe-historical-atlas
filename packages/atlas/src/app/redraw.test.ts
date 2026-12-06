import { describe, expect, it, vi } from 'vitest'

import { DETAIL_FADE_SECONDS } from '../scene/detail/detailView'

import { REDRAW_INPUTS, createRedraw, redrawWhenDrawn, redrawingLayers } from './redraw'
import { SETTLE_SECONDS } from './renderGate'

import type { MapLayers } from '../scene/layers/mapLayers'

// ATLAS-304: what tells the render gate to draw — the reader's inputs, and every change to the layers.

/**
 * A page that hears events, and a clock the test moves.
 * @returns the target, a way to fire an event, and the clock
 */
function page() {
  const listeners = new Map<string, () => void>()
  let now = 0
  return {
    target: {
      addEventListener: (type: string, listener: () => void) => listeners.set(type, listener),
      removeEventListener: (type: string) => listeners.delete(type),
    },
    fire: (type: string) => listeners.get(type)?.(),
    listening: () => listeners.size,
    at: (seconds: number) => {
      now = seconds
    },
    clock: () => now,
  }
}

describe('createRedraw', () => {
  it('draws a moment after any input of the reader — a hover, a key, the panel', () => {
    const p = page()
    const redraw = createRedraw(p.target, p.clock)
    p.at(0)
    redraw.shouldDraw(false, false)
    // The heartbeat's frame, then the map at rest.
    p.at(30)
    redraw.shouldDraw(false, false)
    p.at(30.1)
    expect(redraw.shouldDraw(false, false)).toBe(false)
    p.fire('pointermove')
    p.at(30.5)
    expect(redraw.shouldDraw(false, false)).toBe(true)
  })

  // Review QUAL-003: every input listed is heard, not the pointer alone.
  it('draws after each input it lists', () => {
    for (const type of REDRAW_INPUTS) {
      const p = page()
      const redraw = createRedraw(p.target, p.clock)
      redraw.shouldDraw(false, false)
      p.at(30)
      redraw.shouldDraw(false, false)
      p.at(30.1)
      p.fire(type)
      p.at(30.2)
      expect([type, redraw.shouldDraw(false, false)]).toEqual([type, true])
    }
  })

  it('stops listening once disposed', () => {
    const p = page()
    createRedraw(p.target, p.clock).dispose()
    expect(p.listening()).toBe(0)
  })
})

/**
 * Layers with one change and the quiet ones, each a spy.
 * @returns the layers and their spies
 */
function layers() {
  const spies = {
    rebuildNames: vi.fn(),
    frame: vi.fn(),
    faceCamera: vi.fn(),
    isAnimating: vi.fn(() => false),
    pickTarget: vi.fn(() => null),
    ground: vi.fn(() => null),
    reliefHeights: vi.fn(() => null),
    dispose: vi.fn(),
    addFills: vi.fn(() => true),
  }
  return { layers: spies as unknown as MapLayers, spies }
}

describe('redrawingLayers', () => {
  it('tells of a change after it is made, and hands back what it returns', () => {
    const { layers: inner, spies } = layers()
    const told: string[] = []
    spies.addFills.mockImplementation(() => {
      told.push('added')
      return true
    })
    const wrapped = redrawingLayers(inner, () => told.push('told'))
    expect(wrapped.addFills({} as never, {} as never)).toBe(true)
    wrapped.rebuildNames()
    expect(told).toEqual(['added', 'told', 'told'])
  })

  // Mutation: a wrapper that told of every call would keep a still map drawn forever — the frame calls these each tick.
  it('tells nothing of what only reads, nor of the frame’s own calls', () => {
    const { layers: inner } = layers()
    const invalidate = vi.fn()
    const wrapped = redrawingLayers(inner, invalidate)
    wrapped.frame(0, 1, 0)
    wrapped.faceCamera({} as never, 0)
    wrapped.isAnimating(0)
    wrapped.pickTarget()
    wrapped.ground()
    wrapped.reliefHeights()
    wrapped.dispose()
    expect(invalidate).not.toHaveBeenCalled()
  })

  // Review ARCH-003: the level of detail fades over its own time; a change must buy more, or the fade stops half way.
  it('buys more than the level of detail’s fade', () => {
    expect(SETTLE_SECONDS).toBeGreaterThan(DETAIL_FADE_SECONDS)
  })
})

describe('redrawWhenDrawn', () => {
  // Review ARCH-001: a city's name is laid once its face is ready, after the call that asked for it.
  it('tells once the label is drawn, before the layer lays it, and hands the label on', async () => {
    const order: string[] = []
    const draw = redrawWhenDrawn(
      (name: string) => Promise.resolve(`label of ${name}`),
      () => order.push('told')
    )
    const label = await draw('Paris').then((drawn) => {
      order.push('laid')
      return drawn
    })
    expect([label, order]).toEqual(['label of Paris', ['told', 'laid']])
  })

  it('tells nothing of a label that could not be drawn, and lets the failure through', async () => {
    const invalidate = vi.fn()
    const draw = redrawWhenDrawn(() => Promise.reject(new Error('no face')), invalidate)
    await expect(draw()).rejects.toThrow('no face')
    expect(invalidate).not.toHaveBeenCalled()
  })
})
