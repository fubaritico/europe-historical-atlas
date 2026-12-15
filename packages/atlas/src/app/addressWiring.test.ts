import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { createTranslator } from '@europe-historical-atlas/core/i18n/catalogue'
import { createAtlasStore } from '@europe-historical-atlas/ui/state/atlasStore'

import { ATLAS_MESSAGES } from '../i18n'

import { addressMessage, followAddress, openAddress } from './addressWiring'

import type { OpenAddressDeps } from './addressWiring'

// ATLAS-618, s16: the address read at the opening, kept on the map after.

/**
 * The opening's collaborators, its manifest given.
 * @param years - the manifest's years
 * @returns the collaborators, their mocks exposed
 */
function opening(years: Promise<number[]> = Promise.resolve([500, 1100, 1400])) {
  const deps = {
    base: '/atlas/',
    controls: { setState: vi.fn() },
    tell: vi.fn(),
    years,
    setYear: vi.fn(),
  } satisfies OpenAddressDeps
  return deps
}

/**
 * A page at an address.
 * @param address - its path and query
 * @returns what the opening reads of it
 */
function at(address: string): { location: { pathname: string; search: string } } {
  const [pathname, query] = address.split('?')
  return { location: { pathname: pathname ?? '', search: query === undefined ? '' : `?${query}` } }
}

beforeEach(() => {
  vi.spyOn(console, 'warn').mockImplementation(() => undefined)
})

afterEach(() => {
  vi.restoreAllMocks()
})

describe('openAddress', () => {
  describe('happy path', () => {
    it('opens the year named, its view on the camera at once', async () => {
      const deps = opening()
      const year = openAddress(at('/atlas/1100?vue=1,2,0.7'), deps)
      expect(deps.controls.setState).toHaveBeenCalledWith({ target: [1, 0, 2], zoom: 0.7 })
      expect([await year, deps.setYear.mock.calls]).toEqual([1100, [[1100]]])
      expect(deps.tell).not.toHaveBeenCalled()
    })
  })

  describe('variants', () => {
    // The dev, 2026-12-15: the button opens the oldest map.
    it('opens the oldest map when the address names no year, the view kept in the tab', async () => {
      const deps = opening()
      expect(await openAddress(at('/atlas/'), deps)).toBe(500)
      expect(deps.controls.setState).not.toHaveBeenCalled()
    })
  })

  describe('managed errors', () => {
    it('says a year with no map and opens the nearest', async () => {
      const deps = opening()
      expect(await openAddress(at('/atlas/1450'), deps)).toBe(1400)
      expect(deps.tell).toHaveBeenCalledWith({ kind: 'noMap', asked: 1450, opened: 1400 })
    })

    it('says an address it cannot read, and opens what it could', async () => {
      const deps = opening()
      expect(await openAddress(at('/atlas/1100?vue=x'), deps)).toBe(1100)
      expect(deps.tell).toHaveBeenCalledWith({ kind: 'unreadable' })
      expect(deps.controls.setState).not.toHaveBeenCalled()
    })
  })

  describe('unmanaged errors', () => {
    it('passes a manifest’s failure on, the year set nowhere', async () => {
      const deps = opening(Promise.reject(new Error('no manifest')))
      await expect(openAddress(at('/atlas/1100'), deps)).rejects.toThrow('no manifest')
      expect(deps.setYear).not.toHaveBeenCalled()
    })
  })

  describe('edge cases', () => {
    it('reads a word in place of a year as unreadable, and opens the oldest', async () => {
      const deps = opening()
      expect(await openAddress(at('/atlas/carte'), deps)).toBe(500)
      expect(deps.tell).toHaveBeenCalledWith({ kind: 'unreadable' })
    })
  })
})

describe('addressMessage', () => {
  // The dev, 2026-12-15: the window says the year asked and the map opened.
  it('names the year asked and the nearest map opened', () => {
    const translate = createTranslator(ATLAS_MESSAGES, 'fr')
    expect(addressMessage({ kind: 'noMap', asked: 1450, opened: 1400 }, translate)).toEqual({
      title: 'L’atlas n’a pas de carte pour 1450.',
      text: 'Il s’ouvre sur la carte la plus proche, celle de 1400.',
    })
  })

  it('says an address not read whole', () => {
    const translate = createTranslator(ATLAS_MESSAGES, 'en')
    expect(addressMessage({ kind: 'unreadable' }, translate).title).toBe(
      'The link could not be read entirely.'
    )
  })
})

describe('followAddress', () => {
  describe('happy path', () => {
    it('writes the year as soon as it is shown, replacing the address', () => {
      const store = createAtlasStore()
      const replaceState = vi.fn()
      const page = {
        location: { pathname: '/atlas/', search: '' },
        history: { state: null, replaceState },
        setInterval: vi.fn(() => 1),
        clearInterval: vi.fn(),
      }
      const stop = followAddress(page, '/atlas/', store, {
        getState: () => ({ target: [0, 0, 0], zoom: 0 }),
      })
      store.getState().started([500, 1100], 500)
      expect(replaceState).toHaveBeenCalledWith(null, '', '/atlas/500?vue=0,0,0')
      stop()
      expect(page.clearInterval).toHaveBeenCalledWith(1)
    })
  })

  // L2–L5: the keeper's own suite (`addressKeeper.test.ts`) holds them; this is its wiring to the page and the store.
})
