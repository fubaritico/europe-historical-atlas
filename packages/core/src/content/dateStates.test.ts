import { describe, expect, it } from 'vitest'

import { SOURCE_LICENCES } from '../data/contentFormat'

import { stackOfDates, traceUse } from './dateStates'

describe('stackOfDates', () => {
  describe('happy path', () => {
    it('says a date published, under way or to come, with its number of city sheets', () => {
      const stack = stackOfDates({
        centuries: [1100, 1500, 1700],
        cities: new Map([
          [1100, 13705],
          [1500, 190],
        ]),
        published: new Set([1100]),
      })
      expect(stack).toEqual([
        { year: 1100, state: 'published', cities: 13705 },
        { year: 1500, state: 'under-way', cities: 190 },
        { year: 1700, state: 'to-come', cities: 0 },
      ])
    })
  })

  describe('variants', () => {
    it('adds an intermediate date that has sheets or a map, in its place', () => {
      const stack = stackOfDates({
        centuries: [1100, 1200],
        cities: new Map([[1150, 12]]),
        published: new Set([1180]),
      })
      expect(stack.map(({ year, state }) => [year, state])).toEqual([
        [1100, 'to-come'],
        [1150, 'under-way'],
        [1180, 'published'],
        [1200, 'to-come'],
      ])
    })
  })

  describe('managed errors', () => {
    it('says published a date whose map is online though the base holds no sheet for it', () => {
      const [date] = stackOfDates({
        centuries: [900],
        cities: new Map(),
        published: new Set([900]),
      })
      expect(date).toEqual({ year: 900, state: 'published', cities: 0 })
    })
  })

  describe('unmanaged errors', () => {
    it('reads a year listed with no sheet as to come', () => {
      const [date] = stackOfDates({
        centuries: [],
        cities: new Map([[1300, 0]]),
        published: new Set(),
      })
      expect(date).toEqual({ year: 1300, state: 'to-come', cities: 0 })
    })
  })

  describe('edge cases', () => {
    it('gives an empty stack for nothing', () => {
      expect(stackOfDates({ centuries: [], cities: new Map(), published: new Set() })).toEqual([])
    })

    it('lists a date once, though it is a century, has sheets and is online', () => {
      const stack = stackOfDates({
        centuries: [1100],
        cities: new Map([[1100, 5]]),
        published: new Set([1100]),
      })
      expect(stack).toHaveLength(1)
    })
  })
})

describe('traceUse', () => {
  describe('happy path', () => {
    it('lets a map be traced over a source in the public domain, never over reserved rights', () => {
      expect(traceUse('public-domain')).toBe('tracing')
      expect(traceUse('all-rights-reserved')).toBe('reference')
    })
  })

  describe('variants', () => {
    it.each(['cc0', 'cc-by', 'cc-by-sa'] as const)('lets a map be traced over %s', (licence) => {
      expect(traceUse(licence)).toBe('tracing')
    })

    it.each(['cc-by-nc', 'cc-by-nc-sa', 'cc-by-nd', 'cc-by-nc-nd'] as const)(
      'keeps a map under %s a reference, never traced',
      (licence) => {
        expect(traceUse(licence)).toBe('reference')
      }
    )

    it('answers for every licence of the format', () => {
      expect(SOURCE_LICENCES.map(traceUse)).not.toContain(null)
    })
  })

  describe('managed errors', () => {
    it('says nothing of a source whose licence is not filed', () => {
      expect(traceUse(null)).toBeNull()
    })
  })

  // Levels 4 and 5: not applicable — one table over a closed list, checked whole above.
})
