import { act } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { testStore } from '../../../../canvas/testGestureContext'
import { renderInEnglish } from '../../../testing/renderInEnglish'

import { InertInImageMode } from './InertInImageMode'

/**
 * Mount the wrapper over a real store.
 * @returns the store and the wrapper's element
 */
function mount() {
  const store = testStore()
  const { container } = renderInEnglish(
    <InertInImageMode store={store}>
      <button type="button">Tool</button>
    </InertInImageMode>
  )
  const wrapper = container.querySelector<HTMLElement>('.image-mode-inert')
  if (wrapper === null) throw new Error('the wrapper did not render')
  return { store, wrapper }
}

describe('InertInImageMode', () => {
  describe('happy path', () => {
    it('leaves its content alive while the map is being edited', () => {
      const { wrapper } = mount()

      expect(wrapper.hasAttribute('inert')).toBe(false)
    })

    it('sets its content aside while the images are edited', () => {
      const { store, wrapper } = mount()
      act(() => {
        store.getState().setImageMode(true)
      })

      expect(wrapper.hasAttribute('inert')).toBe(true)
    })
  })

  describe('variants', () => {
    it('wakes its content again when the mode is left', () => {
      const { store, wrapper } = mount()
      act(() => {
        store.getState().setImageMode(true)
      })
      act(() => {
        store.getState().setImageMode(false)
      })

      expect(wrapper.hasAttribute('inert')).toBe(false)
    })
  })

  // L3, L4: N/A — a wrapper that reads one boolean; nothing in it can be refused or fail.
  // L5: N/A — it takes any content and holds none of its own.
})
