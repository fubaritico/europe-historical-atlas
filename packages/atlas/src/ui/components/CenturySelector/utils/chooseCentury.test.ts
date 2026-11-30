import { afterEach, describe, expect, it, vi } from 'vitest'

import { createAtlasStore, interfaceSideOf } from '../../../../state/atlasStore'

import { chooseCentury } from './chooseCentury'

afterEach(() => {
  vi.restoreAllMocks()
})

/**
 * A choice over a store showing 1100.
 * @param busy - whether a map is loading
 * @returns the store and the context
 */
function setup(busy = false) {
  const store = createAtlasStore()
  store.getState().started([1100, 1200], 1100)
  return { store, context: { side: interfaceSideOf(store), shownYear: 1100, busy } }
}

describe('chooseCentury', () => {
  describe('happy path', () => {
    it('asks the year of the century chosen', () => {
      const { store, context } = setup()
      expect(chooseCentury(context, { century: 12, year: 1200 })).toBe(true)
      expect(store.getState().requested?.year).toBe(1200)
    })
  })

  describe('variants', () => {
    it('asks nothing for the century already shown, and takes the choice', () => {
      const { store, context } = setup()
      expect(chooseCentury(context, { century: 11, year: 1100 })).toBe(true)
      expect(store.getState().requested).toBeNull()
    })
  })

  describe('managed errors', () => {
    it('refuses a century with no map, and says so', () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
      const { store, context } = setup()
      expect(chooseCentury(context, { century: 2, year: null })).toBe(false)
      expect(store.getState().requested).toBeNull()
      expect(warn).toHaveBeenCalledOnce()
    })

    it('refuses every choice while a map loads, and says so', () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
      const { store, context } = setup(true)
      expect(chooseCentury(context, { century: 12, year: 1200 })).toBe(false)
      expect(store.getState().requested).toBeNull()
      expect(warn).toHaveBeenCalledOnce()
    })
  })

  // L4: N/A — nothing it calls can fail.

  describe('edge cases', () => {
    it('refuses an arrow with nowhere to go, `null`, and a line outside the list, `undefined`', () => {
      vi.spyOn(console, 'warn').mockImplementation(() => undefined)
      const { context } = setup()
      expect(chooseCentury(context, null)).toBe(false)
      expect(chooseCentury(context, undefined)).toBe(false)
    })
  })
})
