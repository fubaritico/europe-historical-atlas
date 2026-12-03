import { act, render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { createAtlasStore, interfaceSideOf } from '../../state/atlasStore'

import { LoadingBar } from './LoadingBar'

/**
 * A bar over a store whose map has started and whose loading screen is gone.
 * @returns the store
 */
function setup() {
  const store = createAtlasStore()
  store.getState().started([1100, 1200], 1100)
  store.getState().opened()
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
    it('dresses the bar as the loading screen, in the frame « Palmette » with the Λ, the two ends hidden (ATLAS-610)', () => {
      const store = setup()
      act(() => {
        store.getState().loadingBegan('Tracé des frontières…')
      })
      const frame = screen.getByRole('progressbar').closest('.fr')
      expect(frame?.className.split(' ')).toEqual(
        expect.arrayContaining(['v-palmette', 't-lambda', 'atlas-loading'])
      )
      const logo = frame?.querySelector('.atlas-logo')
      expect(logo?.getAttribute('aria-hidden')).toBe('true')
      expect(logo?.className.split(' ')).toContain('anime')
      const ends = screen.getByRole('progressbar').querySelectorAll('.atlas-loading__end')
      expect([...ends].map((end) => end.getAttribute('class'))).toEqual([
        'atlas-loading__end l',
        'atlas-loading__end r',
      ])
      ends.forEach((end) => {
        expect(end.getAttribute('aria-hidden')).toBe('true')
      })
    })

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

    it('shows nothing while the atlas opens: the first map is the loading screen’s (ATLAS-523)', () => {
      const store = createAtlasStore()
      render(<LoadingBar side={interfaceSideOf(store)} />)
      act(() => {
        store.getState().loadingBegan('Lecture du relief…')
      })
      expect(screen.queryByRole('progressbar')).toBeNull()
      act(() => {
        store.getState().opened()
      })
      expect(screen.getByRole('progressbar')).toBeTruthy()
    })
  })
})
