import { afterEach, describe, expect, it, vi } from 'vitest'

import { createAtlasStore, interfaceSideOf } from '../../../state/atlasStore'

import { chooseCentury } from './chooseCentury'

afterEach(() => {
  vi.restoreAllMocks()
})

/**
 * A choice over a store showing 1100.
 * @param year - the year the selector names: 1100, or the one asked while its map loads
 * @returns the store and the context
 */
function setup(year = 1100) {
  const store = createAtlasStore()
  store.getState().started([1100, 1200, 1300], 1100)
  return { store, context: { side: interfaceSideOf(store), year } }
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
    it('asks nothing for the century already named, and takes the choice', () => {
      const { store, context } = setup()
      expect(chooseCentury(context, { century: 11, year: 1100 })).toBe(true)
      expect(store.getState().requested).toBeNull()
    })

    // ATLAS-641: a choice made while a map loads is taken — the newest wins.
    it('asks the century chosen while another map loads', () => {
      const { store, context } = setup(1200)
      expect(chooseCentury(context, { century: 13, year: 1300 })).toBe(true)
      expect(store.getState().requested?.year).toBe(1300)
    })

    // The plausible naive code compares with the map on screen, and would ask nothing here.
    it('asks the map on screen again while another loads, so the one loading is given up', () => {
      const { store, context } = setup(1200)
      expect(chooseCentury(context, { century: 11, year: 1100 })).toBe(true)
      expect(store.getState().requested?.year).toBe(1100)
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
