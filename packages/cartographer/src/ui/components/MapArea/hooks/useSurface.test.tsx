import { renderHook } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { createLocaleStore } from '../../../../i18n/localeStore'
import { LocaleProvider } from '../../LocaleProvider'

import { useSurface } from './useSurface'

import type { SurfaceDeps } from './useSurface'
import type { ReactNode } from 'react'

vi.mock('../utils/startSurface', () => ({ startSurface: vi.fn(() => () => undefined) }))

// One language store for every render, as the application has: the hook depends on it.
const LOCALE = createLocaleStore('en')

/**
 * The language, the same store at every render.
 * @param props - the hook's host
 * @param props.children - the hook's host
 * @returns the host in the language
 */
function InEnglish({ children }: { children: ReactNode }) {
  // Render
  return <LocaleProvider store={LOCALE}>{children}</LocaleProvider>
}

/**
 * The surface's dependencies, stood in: the hook only hands them on.
 * @returns the dependencies
 */
function deps(): SurfaceDeps {
  return Object.fromEntries(
    [
      'store',
      'frame',
      'backdropImage',
      'seaImage',
      'vectorLayers',
      'landMask',
      'style',
      'onHover',
      'onAction',
      'onResult',
      'onFeature',
      'colours',
      'history',
      'imageDesk',
    ].map((key) => [key, { key }])
  ) as unknown as SurfaceDeps
}

describe('useSurface', () => {
  describe('happy path', () => {
    it('starts the surface on its node, and hands back its teardown', async () => {
      const { startSurface } = await import('../utils/startSurface')
      const overlay = { current: document.createElement('canvas') }
      const { result } = renderHook(() => useSurface(deps(), overlay), { wrapper: InEnglish })
      const stop = result.current(document.createElement('canvas'))
      expect(startSurface).toHaveBeenCalledTimes(1)
      expect(typeof stop).toBe('function')
    })
  })

  describe('variants', () => {
    // CARTO-336: an inline ref callback restarted the canvas at every render, 3.6 s a panel docked or floated
    it('hands the same ref callback while the surface is made of the same things', () => {
      const same = deps()
      const overlay = { current: null }
      const { result, rerender } = renderHook(() => useSurface({ ...same }, overlay), {
        wrapper: InEnglish,
      })
      const first = result.current
      rerender()
      expect(result.current).toBe(first)
    })

    it('hands a new one when the backdrop changes', () => {
      const overlay = { current: null }
      const { result, rerender } = renderHook(({ d }) => useSurface(d, overlay), {
        initialProps: { d: deps() },
        wrapper: InEnglish,
      })
      const first = result.current
      rerender({ d: deps() })
      expect(result.current).not.toBe(first)
    })
  })

  // L3, L4: N/A — the overlay's absence is `startSurface`'s to refuse, and tested there

  describe('edge cases', () => {
    it('starts nothing for a node going away', () => {
      const { result } = renderHook(() => useSurface(deps(), { current: null }), {
        wrapper: InEnglish,
      })
      expect(result.current(null)).toBeUndefined()
    })
  })
})
