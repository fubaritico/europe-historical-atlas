import { act, render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { createAtlasStore, interfaceSideOf } from '../../../state/atlasStore'

import { LoadingBar } from './LoadingBar'

/**
 * A bar over a store whose map has started.
 * @returns the store
 */
function setup() {
  const store = createAtlasStore()
  store.getState().started([1100, 1200], 1100)
  render(<LoadingBar side={interfaceSideOf(store)} />)
  return store
}

describe('LoadingBar', () => {
  describe('happy path', () => {
    it('shows the step, the bar filled as far as the map is made, and the percentage', () => {
      const store = setup()
      act(() => {
        store.getState().loadingBegan('Tracé des territoires…')
        store.getState().loadingReported(58, 'Placement des noms des pays…')
      })
      const bar = screen.getByRole('progressbar', { name: 'Placement des noms des pays…' })
      expect(bar.getAttribute('aria-valuenow')).toBe('58')
      expect(screen.getByText('Placement des noms des pays…')).toBeTruthy()
      expect(screen.getByText('58 %')).toBeTruthy()
      expect(bar.style.getPropertyValue('--atlas-loading-value')).toBe('58%')
    })
  })

  describe('variants', () => {
    it('follows the map as it moves on', () => {
      const store = setup()
      act(() => {
        store.getState().loadingBegan('Tracé des territoires…')
      })
      expect(screen.getByRole('progressbar').getAttribute('aria-valuenow')).toBe('0')
      act(() => {
        store.getState().loadingReported(100)
      })
      expect(screen.getByRole('progressbar').getAttribute('aria-valuenow')).toBe('100')
    })
  })

  describe('managed errors', () => {
    it('goes when the map is over, drawn or failed', () => {
      const store = setup()
      act(() => {
        store.getState().loadingBegan('Tracé des territoires…')
        store.getState().loadingEnded()
      })
      expect(screen.queryByRole('progressbar')).toBeNull()
    })
  })

  // L4: N/A — it only reads the store.

  describe('edge cases', () => {
    it('shows nothing while no map is being made', () => {
      setup()
      expect(screen.queryByRole('progressbar')).toBeNull()
    })
  })
})
