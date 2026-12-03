import { act } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { createLocaleStore } from '@europe-historical-atlas/core/i18n/localeStore'
import { createAtlasStore, interfaceSideOf } from '@europe-historical-atlas/ui/state/atlasStore'

import { mountInterface } from './mountInterface'

beforeEach(() => {
  // The loading screen reads the reader's motion setting (ATLAS-523); jsdom has no `matchMedia`.
  vi.stubGlobal('matchMedia', () => ({
    matches: false,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }))
})

afterEach(() => {
  document.body.replaceChildren()
  vi.unstubAllGlobals()
})

/**
 * Mount the interface over a store whose map has started.
 * @returns the store and the mounted interface
 */
function mounted() {
  const store = createAtlasStore()
  store.getState().started([1100, 1200], 1100)
  const faces: ReturnType<typeof mountInterface>[] = []
  act(() => {
    faces.push(
      mountInterface(document.body, {
        side: interfaceSideOf(store),
        locale: createLocaleStore('fr'),
      })
    )
  })
  const [face] = faces
  if (face === undefined) throw new Error('not mounted')
  return { store, face }
}

// ATLAS-519: the React interface, in an element of its own beside the canvas.
describe('mountInterface', () => {
  describe('happy path', () => {
    it('lays the interface in its own element of the host, the site’s bar and the century’s selector in it, in French', () => {
      const canvas = document.createElement('canvas')
      document.body.append(canvas)
      mounted()
      const root = document.body.querySelector('.atlas-interface-root')
      expect(root?.parentElement).toBe(document.body)
      expect(root?.contains(canvas)).toBe(false)
      expect(root?.querySelector('[role="group"]')?.getAttribute('aria-label')).toBe(
        'Siècle de la carte'
      )
      // The site's bar, on the page « Atlas » (ATLAS-614).
      const bar = root?.querySelector('nav[aria-label="Site"]')
      expect(bar?.querySelector('[aria-current="page"]')?.textContent).toBe('Atlas')
    })

    it('takes the page’s own loading screen off once its own is drawn, never before', () => {
      const shell = document.createElement('div')
      shell.id = 'atlas-loading-shell'
      document.body.append(shell)
      const store = createAtlasStore()
      act(() => {
        mountInterface(document.body, {
          side: interfaceSideOf(store),
          locale: createLocaleStore('fr'),
          shell,
        })
      })
      expect(shell.isConnected).toBe(false)
      expect(document.querySelector('.atlas-interface-root .atlas-loading-screen')).toBeTruthy()
    })

    it('makes the interface under the loading screen inert until the atlas is open (review A11Y-001)', () => {
      const store = createAtlasStore()
      const faces: ReturnType<typeof mountInterface>[] = []
      act(() => {
        faces.push(
          mountInterface(document.body, {
            side: interfaceSideOf(store),
            locale: createLocaleStore('fr'),
          })
        )
      })
      const rows = ['top', 'centre', 'bottom'].map((row) =>
        document.querySelector(`.atlas-interface__${row}`)
      )
      expect(rows.map((row) => row?.hasAttribute('inert'))).toEqual([true, true, true])
      expect(document.querySelector('.atlas-loading-screen')?.closest('[inert]')).toBeNull()
      act(() => {
        store.getState().opened()
      })
      expect(rows.map((row) => row?.hasAttribute('inert'))).toEqual([false, false, false])
      // Taken down before the screen's fade ends, as at a hot reload: no timer left behind.
      faces.forEach((face) => {
        face.dispose()
      })
    })

    it('lays the loading screen over it from the first moment, until the atlas is open (ATLAS-523)', () => {
      vi.useFakeTimers()
      const { store } = mounted()
      expect(document.querySelector('.atlas-loading-screen')).toBeTruthy()
      act(() => {
        store.getState().opened()
      })
      act(() => {
        vi.runAllTimers()
      })
      expect(document.querySelector('.atlas-loading-screen')).toBeNull()
      vi.useRealTimers()
    })
  })

  // L2: N/A — one interface, one layout today; the screens come with ATLAS-520 to 524.
  // L3, L4: N/A — mounting decides nothing; what the interface shows is its components' (CenturySelector.test.tsx).

  describe('edge cases', () => {
    it('lets go of the store on dispose, so a hot reload leaves no listener on the old one (review QUAL-002)', () => {
      const store = createAtlasStore()
      store.getState().started([1100], 1100)
      const subscribe = store.subscribe.bind(store)
      let listening = 0
      vi.spyOn(store, 'subscribe').mockImplementation(
        (listener: Parameters<typeof subscribe>[0]) => {
          listening += 1
          const stop = subscribe(listener)
          return () => {
            listening -= 1
            stop()
          }
        }
      )
      const faces: ReturnType<typeof mountInterface>[] = []
      act(() => {
        faces.push(
          mountInterface(document.body, {
            side: interfaceSideOf(store),
            locale: createLocaleStore('fr'),
          })
        )
      })
      expect(listening).toBeGreaterThan(0)
      act(() => {
        faces[0]?.dispose()
      })
      expect(listening).toBe(0)
    })

    it('leaves the page, element and all, on dispose — at the map’s teardown and at a hot reload', () => {
      const { face } = mounted()
      act(() => {
        face.dispose()
      })
      expect(document.body.querySelector('.atlas-interface-root')).toBeNull()
    })
  })
})
