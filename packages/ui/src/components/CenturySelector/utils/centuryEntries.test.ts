import { afterEach, describe, expect, it, vi } from 'vitest'

import { centuryEntries } from './centuryEntries'

const RANGE = { first: 10, last: 13 }

afterEach(() => {
  vi.restoreAllMocks()
})

describe('centuryEntries', () => {
  describe('happy path', () => {
    it('lists every century of the range, each with its map’s year or none', () => {
      expect(centuryEntries([1100, 1200], RANGE)).toEqual([
        { century: 10, year: null },
        { century: 11, year: 1100 },
        { century: 12, year: 1200 },
        { century: 13, year: null },
      ])
    })
  })

  describe('variants', () => {
    it('lists every century as « à venir » before the map has said which years it has', () => {
      expect(centuryEntries([], RANGE).map((entry) => entry.year)).toEqual([null, null, null, null])
    })
  })

  describe('managed errors', () => {
    it('leaves out a map outside the range, and says so', () => {
      const error = vi.spyOn(console, 'error').mockImplementation(() => undefined)
      expect(centuryEntries([1100, 1500], RANGE).map((entry) => entry.year)).toEqual([
        null,
        1100,
        null,
        null,
      ])
      expect(error).toHaveBeenCalledOnce()
    })

    it('keeps the later of two maps of one century, and says so — whichever comes first', () => {
      const error = vi.spyOn(console, 'error').mockImplementation(() => undefined)
      expect(centuryEntries([1100, 1050], RANGE)[1]).toEqual({ century: 11, year: 1100 })
      expect(centuryEntries([1050, 1100], RANGE)[1]).toEqual({ century: 11, year: 1100 })
      expect(error).toHaveBeenCalledTimes(2)
    })
  })

  describe('unmanaged errors', () => {
    it('lets a year before Christ throw, rather than list it somewhere', () => {
      expect(() => centuryEntries([0], RANGE)).toThrow(RangeError)
    })
  })

  describe('edge cases', () => {
    it('puts 1100 in the 11th century and 1001 too, not 1000', () => {
      expect(centuryEntries([1000], RANGE)[0]).toEqual({ century: 10, year: 1000 })
      expect(centuryEntries([1001], RANGE)[1]).toEqual({ century: 11, year: 1001 })
    })
  })
})
