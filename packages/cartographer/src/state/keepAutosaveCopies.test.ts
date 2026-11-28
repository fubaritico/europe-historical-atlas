import { describe, expect, it, vi } from 'vitest'

import { cloneYearDocument } from '@europe-historical-atlas/core/data/yearDocument'

import { UNFRAMED } from '../viewport/viewport'

import { AUTOSAVE_COPIES_KEY, keepAutosaveCopies } from './keepAutosaveCopies'
import { openEmptyYear } from './openEmptyYear'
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
 * @param kept - what it holds under the key at first
 * @returns the storage and its content
 */
function memory(kept: string | null = null) {
  const items = new Map<string, string>()
  if (kept !== null) items.set(AUTOSAVE_COPIES_KEY, kept)
  const storage: PageStorage = {
    getItem: (key) => items.get(key) ?? null,
    setItem: (key, value) => {
      items.set(key, value)
    },
  }
  return { storage, items }
}

// The dev, 2026-11-28: the autosave copies on or off, off by default, the choice kept.
describe('keepAutosaveCopies', () => {
  describe('happy path', () => {
    it('opens with the copies off when nothing is kept', () => {
      const store = testStore()
      keepAutosaveCopies(store, memory().storage)

      expect(store.getState().keepAutosaveCopies).toBe(false)
    })

    it('writes the copies ticked, so a refresh finds them on', () => {
      const store = testStore()
      const { storage, items } = memory()
      keepAutosaveCopies(store, storage)
      store.getState().setKeepAutosaveCopies(true)

      expect(items.get(AUTOSAVE_COPIES_KEY)).toBe('on')
    })
  })

  describe('variants', () => {
    it('puts the copies back on when they were kept on', () => {
      const store = testStore()
      keepAutosaveCopies(store, memory('on').storage)

      expect(store.getState().keepAutosaveCopies).toBe(true)
    })

    it('writes them off again when unticked', () => {
      const store = testStore()
      const { storage, items } = memory('on')
      keepAutosaveCopies(store, storage)
      store.getState().setKeepAutosaveCopies(false)

      expect(items.get(AUTOSAVE_COPIES_KEY)).toBe('off')
    })
  })

  describe('managed errors', () => {
    it('opens with the copies off on a value it cannot read, and says it', () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
      const store = testStore()
      keepAutosaveCopies(store, memory('yes').storage)

      expect(store.getState().keepAutosaveCopies).toBe(false)
      expect(warn).toHaveBeenCalledOnce()
      warn.mockRestore()
    })
  })

  // L4: N/A — the storage is the guarded one, which never throws (`guardedStorage`).

  describe('edge cases', () => {
    it('says nothing for a value kept off', () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
      const store = testStore()
      keepAutosaveCopies(store, memory('off').storage)

      expect(store.getState().keepAutosaveCopies).toBe(false)
      expect(warn).not.toHaveBeenCalled()
      warn.mockRestore()
    })

    it('stops writing once unsubscribed', () => {
      const store = testStore()
      const { storage, items } = memory()
      const stop = keepAutosaveCopies(store, storage)
      stop()
      store.getState().setKeepAutosaveCopies(true)

      expect(items.has(AUTOSAVE_COPIES_KEY)).toBe(false)
    })
  })
})
