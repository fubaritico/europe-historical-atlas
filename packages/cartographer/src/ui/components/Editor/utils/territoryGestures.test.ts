import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { cloneYearDocument } from '@europe-historical-atlas/core/data/yearDocument'
import { sharedBorderDocument } from '@europe-historical-atlas/core/editor/documentFixtures'

import { createCartographerStore } from '../../../../state/store'
import { UNFRAMED } from '../../../../viewport/viewport'

import { territoryGestures } from './territoryGestures'

/**
 * The menu's commands on a real store.
 * @param target - the territory selected, or `null`
 * @returns the store, the commands, and Édition's copy and paste
 */
function bind(target: string | null) {
  const store = createCartographerStore({
    edition: { document: sharedBorderDocument(), clone: cloneYearDocument },
    viewport: { viewport: UNFRAMED },
  })
  store.getState().chooseTarget(target)
  const edit = { onCopy: vi.fn(), onPaste: vi.fn() }
  const onResult = vi.fn()
  return { store, edit, onResult, to: territoryGestures(store, edit, { onResult, locale: 'en' }) }
}

beforeEach(() => {
  vi.spyOn(console, 'warn').mockImplementation(() => undefined)
})

afterEach(() => {
  vi.restoreAllMocks()
})

describe('territoryGestures', () => {
  describe('happy path', () => {
    it('opens each dialogue on the territory selected, and that one alone', () => {
      const { store, to } = bind('hre')
      to.onSync()
      expect([store.getState().territorySync, store.getState().territoryForm]).toEqual([
        'hre',
        null,
      ])
      store.getState().closeTerritorySync()
      to.onEdit()
      expect([store.getState().territorySync, store.getState().territoryForm]).toEqual([
        null,
        'hre',
      ])
    })
  })

  describe('variants', () => {
    it('copies the territory whole, or its sheet, and pastes onto it — never by Édition', () => {
      const { store, edit, to } = bind('hre')
      to.onCopy()
      expect(store.getState().copyAsked).toEqual({ territory: 'hre', what: 'all' })
      to.onCopySheet()
      expect(store.getState().copyAsked).toEqual({ territory: 'hre', what: 'sheet' })
      to.onPaste()
      expect(store.getState().pasteAsked).toEqual({ territory: 'hre' })
      expect(edit.onCopy).not.toHaveBeenCalled()
      expect(edit.onPaste).not.toHaveBeenCalled()
    })

    // s26: a choice of several has no target; Édition's copy takes them all
    it('leaves the copy and the paste to Édition with no territory selected', () => {
      const { store, edit, to } = bind(null)
      to.onCopy()
      to.onPaste()
      expect(edit.onCopy).toHaveBeenCalledOnce()
      expect(edit.onPaste).toHaveBeenCalledOnce()
      expect([store.getState().copyAsked, store.getState().pasteAsked]).toEqual([null, null])
    })
  })

  describe('managed errors', () => {
    it('declines what asks for a territory when none is selected, and says so', () => {
      const { store, to } = bind(null)
      to.onEdit()
      to.onSync()
      to.onCopySheet()
      const { territoryForm, territorySync, copyAsked } = store.getState()
      expect([territoryForm, territorySync, copyAsked]).toEqual([null, null, null])
      expect(console.warn).toHaveBeenCalledTimes(3)
    })
  })

  // L4: N/A — what can throw is the store's, tested in its own suites

  describe('edge cases', () => {
    it('acts on the territory selected when the command is chosen, not when the menu was built', () => {
      const { store, to } = bind('hre')
      store.getState().chooseTarget('fr-couronne')
      to.onEdit()
      expect(store.getState().territoryForm).toBe('fr-couronne')
    })
  })
})
