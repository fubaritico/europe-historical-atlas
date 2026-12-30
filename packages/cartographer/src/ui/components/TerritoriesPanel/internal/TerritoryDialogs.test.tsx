import { act, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { cloneYearDocument } from '@europe-historical-atlas/core/data/yearDocument'
import { sharedBorderDocument } from '@europe-historical-atlas/core/editor/documentFixtures'

import { createCartographerStore } from '../../../../state/store'
import { UNFRAMED } from '../../../../viewport/viewport'
import { renderInEnglish } from '../../../testing/renderInEnglish'

import { TerritoryDialogs } from './TerritoryDialogs'

/**
 * The dialogues alone, with no panel on screen — folded, or never mounted.
 * @returns the store, what was said and the user
 */
function mount() {
  const store = createCartographerStore({
    edition: { document: sharedBorderDocument(), clone: cloneYearDocument },
    viewport: { viewport: UNFRAMED },
  })
  const onResult = vi.fn()
  renderInEnglish(
    <TerritoryDialogs
      store={store}
      onResult={onResult}
      wikidata={{ read: () => Promise.resolve({ found: new Map(), unknown: [] }) }}
    />
  )
  return { store, onResult, user: userEvent.setup() }
}

/**
 * The open dialogue's name.
 * @returns it, or `null` when none is open
 */
const opened = () => document.querySelector('dialog[open]')?.getAttribute('aria-label') ?? null

afterEach(() => {
  vi.restoreAllMocks()
})

describe('TerritoryDialogs', () => {
  describe('happy path', () => {
    it('opens the new territory’s dialogue with no panel on screen', () => {
      const { store } = mount()
      expect(opened()).toBeNull()
      act(() => {
        store.getState().openNewTerritory()
      })
      expect(opened()).toBe('New territory')
    })
  })

  describe('variants', () => {
    it('opens the properties of the territory asked for', () => {
      const { store } = mount()
      act(() => {
        store.getState().openTerritoryForm('hre')
      })
      expect(opened()).toBe('Edit territory')
    })

    it('asks before deleting the territory selected, then deletes it', async () => {
      const { store, onResult, user } = mount()
      act(() => {
        store.getState().chooseTarget('hre')
        store.getState().askDeletion()
      })
      expect(opened()).toBe('Delete territory')
      await user.click(screen.getByRole('button', { name: 'Delete' }))
      expect(store.getState().document.territories.some(({ id }) => id === 'hre')).toBe(false)
      expect(onResult).toHaveBeenCalledOnce()
    })
  })

  describe('managed errors', () => {
    it('asks nothing with no territory selected, and says so in the console', () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
      const { store } = mount()
      act(() => {
        store.getState().askDeletion()
      })
      expect(opened()).toBeNull()
      expect(warn).toHaveBeenCalledWith(expect.stringContaining('delete declined'))
    })
  })

  // L4: N/A — what can throw is the dialogues', tested in their own suites

  describe('edge cases', () => {
    it('asks again for a second deletion after a first was cancelled', async () => {
      const { store, user } = mount()
      act(() => {
        store.getState().chooseTarget('hre')
        store.getState().askDeletion()
      })
      await user.click(screen.getByRole('button', { name: 'Cancel' }))
      expect(opened()).toBeNull()
      act(() => {
        store.getState().askDeletion()
      })
      expect(opened()).toBe('Delete territory')
    })
  })
})
