import { act } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { AUTOMATIC_PALETTE } from '@europe-historical-atlas/core/data/regionPalette'

import { testStore } from '../../../../canvas/testGestureContext'
import { createTerritoryColourSource } from '../../../../state/territoryColourSource'
import { renderInEnglish } from '../../../testing/renderInEnglish'

import { InertToolRail } from './InertToolRail'

/**
 * Mount the rail over a real store, as the editor does.
 * @returns the store and the element that holds the rail
 */
function mount() {
  const store = testStore()
  const { container } = renderInEnglish(
    <InertToolRail store={store} colours={createTerritoryColourSource(AUTOMATIC_PALETTE)} />
  )
  const wrapper = container.querySelector<HTMLElement>('.image-mode-inert')
  if (wrapper === null) throw new Error('the rail is not wrapped')
  return { store, wrapper }
}

describe('InertToolRail', () => {
  describe('happy path', () => {
    it('holds the tools, alive while the map is being edited', () => {
      const { wrapper } = mount()

      expect(wrapper.querySelector('button')).not.toBeNull()
      expect(wrapper.hasAttribute('inert')).toBe(false)
    })

    it('sets the tools aside while the images are edited', () => {
      const { store, wrapper } = mount()
      act(() => {
        store.getState().setImageMode(true)
      })

      expect(wrapper.hasAttribute('inert')).toBe(true)
      expect(wrapper.querySelector('button')).not.toBeNull()
    })
  })

  // L3, L4: N/A — the wrapper reads one boolean; the rail's own gestures are the rail's tests.
})
