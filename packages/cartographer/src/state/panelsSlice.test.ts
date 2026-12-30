import { afterEach, describe, expect, it, vi } from 'vitest'

import { cloneYearDocument } from '@europe-historical-atlas/core/data/yearDocument'

import { UNFRAMED } from '../viewport/viewport'

import { openEmptyYear } from './openEmptyYear'
import {
  DEFAULT_PANEL_LAYOUT,
  DOCK_WIDTH_RANGE,
  UNFOLDED_FLOAT_HEIGHT,
  openDocked,
  withPanelDocked,
  withPanelFloating,
} from './panelsSlice'
import { createCartographerStore } from './store'

afterEach(() => {
  vi.restoreAllMocks()
})

/**
 * A store on an empty 1100.
 * @returns the store
 */
function testStore() {
  return createCartographerStore({
    edition: { document: openEmptyYear(1100), clone: cloneYearDocument },
    viewport: { viewport: UNFRAMED },
  })
}

const RECT = { x: 400, y: 200, width: 280, height: 200 }

// CARTO-342: the panels docked in the right column or floating, written on release.
describe('panelsSlice', () => {
  describe('happy path', () => {
    it('opens with every panel docked in the opening order, at the design’s width', () => {
      expect(testStore().getState().panelLayout).toEqual(DEFAULT_PANEL_LAYOUT)
    })

    it('floats {Layers} at a rectangle, out of the column, and docks it back at the top', () => {
      const store = testStore()
      store.getState().floatPanel('layers', RECT)
      expect(store.getState().panelLayout.docked).toEqual([
        'territories',
        'line',
        'overrides',
        'cities',
        'images',
        'envelope',
        'transform',
      ])
      // Folded in the column, it floats open (CARTO-336)
      expect(store.getState().panelLayout.floating).toEqual({
        layers: { ...RECT, height: UNFOLDED_FLOAT_HEIGHT },
      })
      store.getState().dockPanel('layers', 0)
      expect(store.getState().panelLayout.docked).toEqual([
        'layers',
        'territories',
        'line',
        'overrides',
        'cities',
        'images',
        'envelope',
        'transform',
      ])
      expect(store.getState().panelLayout.floating).toEqual({})
    })
  })

  describe('variants', () => {
    it('moves a docked panel within the column', () => {
      expect(withPanelDocked(DEFAULT_PANEL_LAYOUT, 'cities', 1).docked).toEqual([
        'territories',
        'cities',
        'line',
        'overrides',
        'layers',
        'images',
        'envelope',
        'transform',
      ])
    })

    it('moves a floating panel to another rectangle', () => {
      const once = withPanelFloating(DEFAULT_PANEL_LAYOUT, 'line', RECT)
      expect(withPanelFloating(once, 'line', { ...RECT, x: 10 }).floating).toEqual({
        line: { ...RECT, x: 10 },
      })
    })

    it('sets the column’s width within its range, and a docked panel’s height', () => {
      const store = testStore()
      store.getState().setDockWidth(9999)
      store.getState().setPanelHeight('layers', 180.4)
      expect([
        store.getState().panelLayout.dockWidth,
        store.getState().panelLayout.heights,
      ]).toEqual([DOCK_WIDTH_RANGE.max, { layers: 180 }])
    })
  })

  describe('managed errors', () => {
    it('refuses a width or a height that is no number, says it, and keeps the layout', () => {
      const error = vi.spyOn(console, 'error').mockImplementation(() => undefined)
      const store = testStore()
      store.getState().setDockWidth(Number.NaN)
      store.getState().setPanelHeight('layers', -3)
      expect(store.getState().panelLayout).toEqual(DEFAULT_PANEL_LAYOUT)
      expect(error).toHaveBeenCalledTimes(2)
    })
  })

  // L4: N/A — plain values.

  describe('edge cases', () => {
    it('empties the column when every panel floats', () => {
      let layout = DEFAULT_PANEL_LAYOUT
      for (const id of DEFAULT_PANEL_LAYOUT.docked) layout = withPanelFloating(layout, id, RECT)
      expect(layout.docked).toEqual([])
    })

    it('brings a kept layout’s width back within the column’s range', () => {
      const store = testStore()
      store.getState().setPanelLayout({ ...DEFAULT_PANEL_LAYOUT, dockWidth: 5 })
      expect(store.getState().panelLayout.dockWidth).toBe(DOCK_WIDTH_RANGE.min)
    })

    it('docks at the bottom a place past the end', () => {
      expect(withPanelDocked(DEFAULT_PANEL_LAYOUT, 'territories', 99).docked.at(-1)).toBe(
        'territories'
      )
    })

    it('stays out of the undo line', () => {
      const store = testStore()
      const version = store.getState().version
      store.getState().floatPanel('cities', RECT)
      expect(store.getState().version).toBe(version)
    })
  })

  // CARTO-710: the floating panel last handled is drawn in front of the others.
  describe('the floating panels’ order', () => {
    it('opens with no panel in front of another', () => {
      expect(testStore().getState().panelFront).toEqual([])
    })

    it('puts a panel in front when it is floated, and brings the one under it forward', () => {
      const store = testStore()
      store.getState().floatPanel('cities', RECT)
      store.getState().floatPanel('layers', RECT)
      expect(store.getState().panelFront).toEqual(['cities', 'layers'])
      store.getState().bringPanelToFront('cities')
      expect(store.getState().panelFront).toEqual(['layers', 'cities'])
    })

    it('takes a docked panel out of the order', () => {
      const store = testStore()
      store.getState().floatPanel('cities', RECT)
      store.getState().floatPanel('layers', RECT)
      store.getState().dockPanel('cities', 0)
      expect(store.getState().panelFront).toEqual(['layers'])
    })

    it('leaves a docked panel out of the order when it is brought forward', () => {
      const store = testStore()
      store.getState().floatPanel('cities', RECT)
      store.getState().bringPanelToFront('territories')
      expect(store.getState().panelFront).toEqual(['cities'])
    })

    it('writes nothing when the panel is already in front', () => {
      const store = testStore()
      store.getState().floatPanel('cities', RECT)
      const listener = vi.fn()
      const stop = store.subscribe(listener)
      store.getState().bringPanelToFront('cities')
      stop()
      expect(listener).not.toHaveBeenCalled()
    })

    it('leaves the kept layout untouched', () => {
      const store = testStore()
      store.getState().floatPanel('cities', RECT)
      const layout = store.getState().panelLayout
      store.getState().floatPanel('layers', RECT)
      store.getState().bringPanelToFront('cities')
      expect(Object.keys(store.getState().panelLayout)).toEqual(Object.keys(layout))
    })
  })

  // CARTO-336, the dev: one docked panel open at a time.
  describe('the docked panel open', () => {
    it('opens {Territories}, and the one chosen once it is', () => {
      const store = testStore()
      expect(openDocked(store.getState().panelLayout, store.getState().openPanel)).toBe(
        'territories'
      )
      store.getState().openDockedPanel('cities')
      expect(openDocked(store.getState().panelLayout, store.getState().openPanel)).toBe('cities')
    })

    it('opens the column’s first when the one chosen floats, and the one chosen again once docked back', () => {
      const store = testStore()
      store.getState().floatPanel('territories', RECT)
      const { panelLayout, openPanel } = store.getState()
      expect(openDocked(panelLayout, openPanel)).toBe(panelLayout.docked[0])
      store.getState().dockPanel('territories', 2)
      expect(openDocked(store.getState().panelLayout, store.getState().openPanel)).toBe(
        'territories'
      )
    })

    // The dev: « lorsque je sors un panneau du doc, il doit être sorti ouvert »
    it('floats a folded panel open, at the default height, its head where it was dropped', () => {
      const store = testStore()
      store.getState().floatPanel('cities', { x: 10, y: 20, width: 280, height: 25 })
      expect(store.getState().panelLayout.floating.cities).toEqual({
        x: 10,
        y: 20,
        width: 280,
        height: UNFOLDED_FLOAT_HEIGHT,
      })
    })

    it('floats a folded panel at the height the author gave it in the column', () => {
      const store = testStore()
      store.getState().setPanelHeight('cities', 410)
      store.getState().floatPanel('cities', { x: 10, y: 20, width: 280, height: 25 })
      expect(store.getState().panelLayout.floating.cities?.height).toBe(410)
    })

    it('floats the open panel, and resizes a floating one, at the rectangle handed over', () => {
      const store = testStore()
      store.getState().floatPanel('territories', { x: 10, y: 20, width: 280, height: 500 })
      expect(store.getState().panelLayout.floating.territories?.height).toBe(500)
      store.getState().floatPanel('territories', { x: 10, y: 20, width: 280, height: 90 })
      expect(store.getState().panelLayout.floating.territories?.height).toBe(90)
    })

    it('has none open in an empty column', () => {
      expect(openDocked({ ...DEFAULT_PANEL_LAYOUT, docked: [] }, 'territories')).toBeNull()
    })
  })
})
