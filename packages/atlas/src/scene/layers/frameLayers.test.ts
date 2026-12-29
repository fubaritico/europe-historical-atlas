import { Object3D } from 'three'
import { describe, expect, it, vi } from 'vitest'

import { createMapSources } from '../../sources/mapSources'
import { createDevState } from '../../tunables/devState'
import { createDetailState } from '../detail/detailView'
import * as exactFills from '../political/paintsExactFills'

import { frameLineWork, frameRelief } from './frameLayers'

import type { LayerContext, LayerHandles } from './layerContext'

/** The layers laid on the relief that keep a height of their own, and are told the relief's scale instead. */
const TOLD = ['edge', 'events', 'banner'] as const

/** The layers laid on the relief that are scaled as a whole. */
const SCALED = ['coastline', 'rivers', 'borders', 'fills', 'tribes', 'hatches', 'names'] as const

/** The layers on the scene that are not on the relief, and must never follow it. */
const FLAT = ['rhumb', 'compass', 'sheet', 'frame', 'labels', 'title'] as const

/**
 * A context whose every drawn layer is a stand-in: an object to scale, and a scale setter to spy on.
 * @returns the context, and the relief stand-in
 */
function standIns(): { context: LayerContext; relief: Object3D } {
  const relief = new Object3D()
  const handles: Record<string, unknown> = {
    relief,
    texture: null,
    sheetTexture: null,
    tribeCut: null,
  }
  for (const key of TOLD) handles[key] = { object: new Object3D(), setReliefScale: vi.fn() }
  for (const key of [...SCALED, ...FLAT]) handles[key] = { object: new Object3D() }
  const dev = createDevState()
  dev.relief.exaggeration = 3
  dev.relief.exaggZoomIn = 1
  const context = {
    dev,
    sources: createMapSources(),
    handles: handles as unknown as LayerHandles,
  } as unknown as LayerContext
  return { context, relief }
}

/**
 * A stand-in layer, by key.
 * @param context - the context holding it
 * @param key - its handle
 * @returns it
 */
function layer(context: LayerContext, key: string): { object: Object3D; setReliefScale?: unknown } {
  return (context.handles as unknown as Record<string, { object: Object3D }>)[key] as {
    object: Object3D
  }
}

describe('frameRelief', () => {
  describe('happy path', () => {
    it('scales the relief by the exaggeration', () => {
      const { context, relief } = standIns()
      frameRelief(context, 0)
      expect(relief.scale.y).toBe(3)
    })
  })

  describe('variants', () => {
    it('scales every layer laid on the relief by the relief’s own scale', () => {
      const { context } = standIns()
      frameRelief(context, 0)
      for (const key of SCALED) expect(layer(context, key).object.scale.y, key).toBe(3)
    })

    it('tells the relief’s scale to the layers that keep a height of their own', () => {
      const { context } = standIns()
      frameRelief(context, 0)
      for (const key of TOLD)
        expect(layer(context, key).setReliefScale, key).toHaveBeenCalledWith(3)
    })

    it('leaves every layer that is not on the relief at its own scale', () => {
      const { context } = standIns()
      frameRelief(context, 0)
      for (const key of FLAT) expect(layer(context, key).object.scale.y, key).toBe(1)
    })
  })

  // L3: N/A — nothing is refused
  // L4: N/A — no async work, nothing external

  describe('edge cases', () => {
    it('does nothing before the relief is built', () => {
      const { context } = standIns()
      ;(context.handles as unknown as Record<string, unknown>).relief = null
      frameRelief(context, 0)
      for (const key of SCALED) expect(layer(context, key).object.scale.y, key).toBe(1)
    })

    it('skips a layer laid on the relief that is not built yet', () => {
      const { context, relief } = standIns()
      ;(context.handles as unknown as Record<string, unknown>).rivers = null
      expect(() => {
        frameRelief(context, 0)
      }).not.toThrow()
      expect(relief.scale.y).toBe(3)
    })
  })
})

describe('frameLineWork', () => {
  // The guard behind the panel's exemption of the names' sizes on screen (`devPanel.test`): they fire no callback, so
  // only this says they reach the layer every frame.
  it('hands the names’ layer the camera’s zoom and the panel’s settings, every frame', () => {
    const setZoom = vi.fn()
    const dev = createDevState()
    const handles = {
      rivers: null,
      fills: null,
      tribes: null,
      borders: null,
      coastline: null,
      rhumb: null,
      names: {
        setDetail: vi.fn(),
        setZoom,
        setWatermark: vi.fn(),
        setBlur: vi.fn(),
        setReveal: vi.fn(),
      },
    }
    const context = {
      dev,
      sources: createMapSources(),
      handles: handles as unknown as LayerHandles,
      reveal: { value: 1 },
      detail: createDetailState(),
    } as unknown as LayerContext
    frameLineWork(context, 0.5, 120, 0)
    expect(setZoom).toHaveBeenCalledWith(0.5, dev.names)
    // Past the close-up zoom, the names take the borders' whole blur.
    expect(handles.names.setBlur).toHaveBeenCalledWith(dev.names.blur)
  })

  // The levels of detail (`files/plans/atlas/detail-levels.md`): the frame hands their faded view to the names, the
  // cities and the fills — two frames apart in time, since the first only snaps.
  it('hands the level of detail’s view to the names, the cities and the fills, faded in time', () => {
    const dev = createDevState()
    const sources = createMapSources()
    sources.homageDepth = 1
    const handles = {
      rivers: null,
      fills: { setDetail: vi.fn(), setLook: vi.fn() },
      tribes: null,
      borders: null,
      coastline: null,
      rhumb: null,
      names: {
        setDetail: vi.fn(),
        setZoom: vi.fn(),
        setWatermark: vi.fn(),
        setBlur: vi.fn(),
        setReveal: vi.fn(),
      },
      events: { setReveal: vi.fn(), setBlur: vi.fn(), setDetailView: vi.fn() },
    }
    const context = {
      dev,
      sources,
      handles: handles as unknown as LayerHandles,
      reveal: { value: 1 },
      detail: createDetailState(),
    } as unknown as LayerContext
    // A payload year: the bake carries every colour, so the fills show the whole homage whatever the level.
    const exact = vi.spyOn(exactFills, 'paintsExactFills').mockReturnValue(true)

    frameLineWork(context, 0, 120, 0)
    // Twenty frames into the next level: a fade counts at most a short gap between two (ATLAS-304), so it takes several.
    for (let i = 1; i <= 20; i++) frameLineWork(context, 0.9, 120, i / 2)

    const watermarks = handles.names.setWatermark.mock.calls.map(([share]) => share as number)
    expect([watermarks[0], watermarks.at(-1)]).toEqual([1, expect.closeTo(0.4)])
    const details = handles.fills.setDetail.mock.calls.map(([detail]) => detail as number)
    expect([details[0], details.at(-1)]).toEqual([0, 1])
    expect(handles.events.setDetailView).toHaveBeenCalledTimes(21)
    exact.mockReturnValue(false)
    frameLineWork(context, 0, 120, 20)
    expect(handles.fills.setDetail).toHaveBeenLastCalledWith(sources.homageDepth)
    exact.mockRestore()
  })

  // ATLAS-611, the dev, 2026-12-01: the banner rises from level 2 on, the one entered at 0.65.
  it('raises the territory’s banner from level 2 on, and lowers it below', () => {
    const banner = { setDetail: vi.fn(), setRaised: vi.fn() }
    const context = {
      dev: createDevState(),
      sources: createMapSources(),
      handles: { banner } as unknown as LayerHandles,
      reveal: { value: 1 },
      detail: createDetailState(),
    } as unknown as LayerContext

    for (const zoom of [0, 0.5, 0.7, 0.9, 0.5]) frameLineWork(context, zoom, 120, 0)

    expect(banner.setRaised.mock.calls.map(([raised]) => raised as boolean)).toEqual([
      false,
      false,
      true,
      true,
      false,
    ])
  })

  // ATLAS-302: the blur reads the borders without the relief, so it must be off when the relief may hide them.
  // The dev, 2026-11-09: the closeness is the level's, never the zoom's — whole from the second level, nought afar.
  it('blurs the borders by the panel’s reach times the level’s closeness, and not at all when the relief may hide them', () => {
    const setBlur = vi.fn()
    const dev = createDevState()
    dev.political.borderBlur = 2
    const borders = {
      setDetail: vi.fn(),
      setWidthScale: vi.fn(),
      setOpacityScale: vi.fn(),
      setCloseness: vi.fn(),
      setDashScale: vi.fn(),
      setBlur,
    }
    const handles = {
      rivers: null,
      fills: null,
      tribes: null,
      borders,
      coastline: null,
      rhumb: null,
      names: null,
    }
    const context = {
      dev,
      sources: createMapSources(),
      handles: handles as unknown as LayerHandles,
      reveal: { value: 1 },
      detail: createDetailState(),
    } as unknown as LayerContext
    frameLineWork(context, 0.9, 120, 0)
    expect(setBlur).toHaveBeenLastCalledWith(2)
    dev.political.borderOnTop = false
    frameLineWork(context, 0.9, 120, 0)
    expect(setBlur).toHaveBeenLastCalledWith(0)
  })

  it('keeps the borders’ far look between two zooms of the first level: no look between two', () => {
    const borders = {
      setDetail: vi.fn(),
      setWidthScale: vi.fn(),
      setOpacityScale: vi.fn(),
      setCloseness: vi.fn(),
      setDashScale: vi.fn(),
      setBlur: vi.fn(),
    }
    const context = {
      dev: createDevState(),
      sources: createMapSources(),
      handles: { borders } as unknown as LayerHandles,
      reveal: { value: 1 },
      detail: createDetailState(),
    } as unknown as LayerContext
    frameLineWork(context, 0.1, 120, 0)
    frameLineWork(context, 0.3, 300, 1)
    expect([
      borders.setCloseness.mock.calls.map(([closeness]) => closeness as number),
      // The dashes keep the scale the level was entered with: they lie still on the ground (the dev, 2026-11-09).
      borders.setDashScale.mock.calls.map(([scale]) => scale as number),
    ]).toEqual([
      [0, 0],
      [120, 120],
    ])
  })

  // The dev, 2026-10-29: everything but the relief fades in together at startup.
  it('multiplies the countries’, the hatches’, the names’ and the events’ opacity by how far they have come in', () => {
    const dev = createDevState()
    const handles = {
      rivers: null,
      fills: { setDetail: vi.fn(), setLook: vi.fn() },
      tribes: { setLook: vi.fn(), setFeather: vi.fn(), setDetail: vi.fn() },
      hatches: { setLook: vi.fn(), setDetail: vi.fn() },
      borders: null,
      coastline: null,
      rhumb: null,
      names: {
        setDetail: vi.fn(),
        setZoom: vi.fn(),
        setWatermark: vi.fn(),
        setBlur: vi.fn(),
        setReveal: vi.fn(),
      },
      events: { setZoom: vi.fn(), setBlur: vi.fn(), setReveal: vi.fn() },
    }
    const context = {
      dev,
      sources: createMapSources(),
      handles: handles as unknown as LayerHandles,
      reveal: { value: 0.25 },
      detail: createDetailState(),
    } as unknown as LayerContext
    frameLineWork(context, 0.5, 120, 0)
    // A contested vassal's band shows at the fills' own level of homage.
    expect(handles.hatches.setDetail.mock.lastCall).toEqual(handles.fills.setDetail.mock.lastCall)
    // So does a vassal tribe, which its suzerain's fill holds until then (ATLAS-828).
    expect(handles.tribes.setDetail.mock.lastCall).toEqual(handles.fills.setDetail.mock.lastCall)
    expect([
      handles.fills.setLook.mock.lastCall,
      handles.tribes.setLook.mock.lastCall,
      handles.hatches.setLook.mock.lastCall,
      handles.names.setReveal.mock.lastCall,
      handles.events.setReveal.mock.lastCall,
    ]).toEqual([
      [dev.texture.politicalMode, dev.texture.politicalStrength * 0.25],
      [dev.texture.politicalMode, dev.texture.politicalStrength * 0.25],
      [dev.texture.politicalMode, dev.texture.politicalStrength * 0.25],
      [0.25],
      [0.25],
    ])
  })
})
