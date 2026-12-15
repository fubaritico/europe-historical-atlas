import { describe, expect, it } from 'vitest'

import { firstYearOf, mapAddressOf, yearOfAddress } from './mapAddress'

// ATLAS-618: the year in the path, no view (the dev, 2026-12-15); no year, the oldest map; a year with no map, the
// nearest.

describe('mapAddress', () => {
  describe('happy path', () => {
    it('reads the year of an address, and writes the address of a year', () => {
      expect([yearOfAddress('/atlas/1200', '/atlas/'), mapAddressOf('/atlas/', 1200)]).toEqual([
        1200,
        '/atlas/1200',
      ])
    })

    it('opens the year named when the atlas has its map', () => {
      expect(firstYearOf(1300, [500, 1100, 1300])).toEqual({ year: 1300, missing: null })
    })
  })

  describe('variants', () => {
    // The dev, 2026-12-15: no year, the oldest — even 500, even the least finished.
    it('opens the oldest map when the address names no year', () => {
      expect(firstYearOf(null, [1100, 500, 1400])).toEqual({ year: 500, missing: null })
    })

    it.each([
      ['the atlas alone', '/atlas/'],
      ['the atlas without its slash', '/atlas'],
      ['the atlas’s page by its file', '/atlas/index.html'],
    ])('reads no year in %s', (_, path) => {
      expect(yearOfAddress(path, '/atlas/')).toBeNull()
    })

    it('reads a year with its slash written', () => {
      expect(yearOfAddress('/atlas/500/', '/atlas/')).toBe(500)
    })

    it('keeps the query as it is', () => {
      expect(mapAddressOf('/atlas/', 1100, '?icons=crown')).toBe('/atlas/1100?icons=crown')
    })
  })

  describe('managed errors', () => {
    // The dev, 2026-12-15: the nearest in date; as near, the older.
    it('opens the nearest map for a year the atlas has no map for, and names it', () => {
      expect(firstYearOf(1420, [500, 1100, 1400])).toEqual({ year: 1400, missing: 1420 })
      expect(firstYearOf(900, [500, 1100, 1400])).toEqual({ year: 1100, missing: 900 })
    })

    it('opens the older of two maps as near', () => {
      expect(firstYearOf(1450, [1400, 500, 1500])).toEqual({ year: 1400, missing: 1450 })
    })

    it('opens the first map for a year before it, the last for a year after it', () => {
      expect([firstYearOf(100, [500, 1100]).year, firstYearOf(1900, [500, 1100]).year]).toEqual([
        500, 1100,
      ])
    })

    it.each([
      ['a word', '/atlas/carte'],
      ['a path deeper than a year', '/atlas/1200/x'],
    ])('reads %s as a year that cannot be read', (_, path) => {
      expect(yearOfAddress(path, '/atlas/')).toBe('unreadable')
    })
  })

  describe('unmanaged errors', () => {
    it('refuses to open an atlas with no map at all', () => {
      expect(() => firstYearOf(null, [])).toThrow('no map')
    })
  })

  describe('edge cases', () => {
    it('reads no year off the atlas’s base', () => {
      expect(yearOfAddress('/sources/1200', '/atlas/')).toBeNull()
    })
  })
})
