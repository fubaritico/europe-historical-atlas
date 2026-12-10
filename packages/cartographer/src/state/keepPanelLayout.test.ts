import { describe, expect, it, vi } from 'vitest'

import { cloneYearDocument } from '@europe-historical-atlas/core/data/yearDocument'

import { PANEL_LAYOUT_KEY } from '../persistence/panelLayoutStorage'
import { UNFRAMED } from '../viewport/viewport'

import { keepPanelLayout } from './keepPanelLayout'
import { openEmptyYear } from './openEmptyYear'
import { DEFAULT_PANEL_LAYOUT } from './panelsSlice'
import { createCartographerStore } from './store'

import type { PageStorage } from '../persistence/guardedStorage'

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

/**
 * A storage in memory.
 * @param seed - what it holds at the start
 * @returns the storage and its content
 */
function memory(seed: Record<string, string> = {}) {
  const items = new Map<string, string>(Object.entries(seed))
  const storage: PageStorage = {
    getItem: (key) => items.get(key) ?? null,
    setItem: (key, value) => {
      items.set(key, value)
    },
  }
  return { storage, items }
}

describe('keepPanelLayout', () => {
  describe('happy path', () => {
    it('writes the layout at each change', () => {
      const store = testStore()
      const { storage, items } = memory()
      keepPanelLayout(store, storage)
      store.getState().setPanelLayout({ ...DEFAULT_PANEL_LAYOUT, dockWidth: 333 })

      expect(JSON.parse(items.get(PANEL_LAYOUT_KEY) ?? 'null')).toMatchObject({ dockWidth: 333 })
    })

    it('puts the kept layout back in the store at opening', () => {
      const first = testStore()
      const { storage } = memory()
      keepPanelLayout(first, storage)
      first.getState().setPanelLayout({ ...DEFAULT_PANEL_LAYOUT, dockWidth: 333 })

      const second = testStore()
      keepPanelLayout(second, storage)

      expect(second.getState().panelLayout.dockWidth).toBe(333)
    })
  })

  describe('managed errors', () => {
    it('opens on the default layout when nothing is kept', () => {
      const store = testStore()
      keepPanelLayout(store, memory().storage)

      expect(store.getState().panelLayout).toEqual(DEFAULT_PANEL_LAYOUT)
    })

    it('opens on the default layout, said in the console, when what is kept cannot be read', () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
      const store = testStore()
      keepPanelLayout(store, memory({ [PANEL_LAYOUT_KEY]: '{not json' }).storage)

      expect(store.getState().panelLayout).toEqual(DEFAULT_PANEL_LAYOUT)
      expect(warn).toHaveBeenCalled()
      warn.mockRestore()
    })
  })

  describe('edge cases', () => {
    it('stops writing once unsubscribed', () => {
      const store = testStore()
      const { storage, items } = memory()
      keepPanelLayout(store, storage)()
      store.getState().setPanelLayout({ ...DEFAULT_PANEL_LAYOUT, dockWidth: 444 })

      expect(items.has(PANEL_LAYOUT_KEY)).toBe(false)
    })
  })
})
