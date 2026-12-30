import { describe, expect, it } from 'vitest'

import { cloneYearDocument } from '@europe-historical-atlas/core/data/yearDocument'

import { CARRIED_VIEW_KEY } from '../persistence/carriedView'
import { CITY_FILTERS_KEY } from '../persistence/cityFiltersStorage'
import { LIST_VIEW_KEY } from '../persistence/listViewStorage'
import { PANEL_LAYOUT_KEY } from '../persistence/panelLayoutStorage'
import { UNFRAMED } from '../viewport/viewport'

import { keepAuthorChoices } from './keepAuthorChoices'
import { AUTOSAVE_COPIES_KEY } from './keepAutosaveCopies'
import { openEmptyYear } from './openEmptyYear'
import { DEFAULT_PANEL_LAYOUT } from './panelsSlice'
import { createCartographerStore } from './store'

import type { PageStorage } from '../persistence/guardedStorage'

/**
 * A store on an empty 1100, as the slices' own tests make it.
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
 * @returns the storage and its content
 */
function memory() {
  const items = new Map<string, string>()
  const storage: PageStorage = {
    getItem: (key) => items.get(key) ?? null,
    setItem: (key, value) => {
      items.set(key, value)
    },
  }
  return { storage, items }
}

describe('keepAuthorChoices', () => {
  describe('happy path', () => {
    it('wires each of the five keepers, each to its storage', () => {
      const store = testStore()
      const page = memory()
      const tab = memory()
      keepAuthorChoices(store, { page: page.storage, tab: tab.storage })
      store.getState().setCityHolderTicked('wd:Q12548', true)
      store.getState().setListQuery('territories', 'Fra')
      store.getState().setViewport({ ...UNFRAMED, scale: 2 })
      store.getState().setKeepAutosaveCopies(true)
      store.getState().setPanelLayout({ ...DEFAULT_PANEL_LAYOUT, dockWidth: 333 })

      expect([...page.items.keys()].sort()).toEqual(
        [AUTOSAVE_COPIES_KEY, CITY_FILTERS_KEY, LIST_VIEW_KEY, PANEL_LAYOUT_KEY].sort()
      )
      expect([...tab.items.keys()]).toEqual([CARRIED_VIEW_KEY])
    })
  })

  // L2, L3, L4: N/A — each keeper's variants and errors are tested in its own suite; this only gathers them.

  describe('edge cases', () => {
    it('stops every keeper at once', () => {
      const store = testStore()
      const page = memory()
      const tab = memory()
      const stop = keepAuthorChoices(store, { page: page.storage, tab: tab.storage })
      stop()
      store.getState().setCityHolderTicked('wd:Q12548', true)
      store.getState().setListQuery('territories', 'Fra')
      store.getState().setViewport({ ...UNFRAMED, scale: 2 })
      store.getState().setKeepAutosaveCopies(true)
      store.getState().setPanelLayout({ ...DEFAULT_PANEL_LAYOUT, dockWidth: 333 })

      expect(page.items.size + tab.items.size).toBe(0)
    })
  })
})
