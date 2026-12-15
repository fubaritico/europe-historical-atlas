import { describe, expect, it } from 'vitest'

import { firstYearOf, mapAddressOf, readMapAddress } from './mapAddress'

// ATLAS-618, s16: the year in the path, the view in the query; no year, the oldest map (the dev, 2026-12-15).

describe('mapAddress', () => {
  describe('happy path', () => {
    it('reads the year and the view of an address', () => {
      expect(readMapAddress('/atlas/1200', '?vue=0.5,-1.25,0.65', '/atlas/')).toEqual({
        year: 1200,
        view: { target: [0.5, 0, -1.25], zoom: 0.65 },
      })
    })

    it('writes the address it reads back', () => {
      const address = mapAddressOf('/atlas/', 1200, { target: [0.5, 0, -1.25], zoom: 0.65 })
      expect(address).toBe('/atlas/1200?vue=0.5,-1.25,0.65')
      const [path, query] = address.split('?')
      expect(readMapAddress(path ?? '', `?${query ?? ''}`, '/atlas/').year).toBe(1200)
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
      expect(readMapAddress(path, '', '/atlas/').year).toBeNull()
    })

    it('reads a year with its slash written, and no view without the key', () => {
      expect(readMapAddress('/atlas/500/', '?icons=crown', '/atlas/')).toEqual({
        year: 500,
        view: null,
      })
    })

    it('keeps the query’s other keys, and rounds the view to four decimals', () => {
      expect(
        mapAddressOf(
          '/atlas/',
          1100,
          { target: [0.123456, 0, -0.00001], zoom: 1 },
          '?icons=crown&vue=1,1,1'
        )
      ).toBe('/atlas/1100?icons=crown&vue=0.1235,0,1')
    })

    it('writes no view when none is given', () => {
      expect(mapAddressOf('/atlas/', 1100, null, '?vue=1,1,1')).toBe('/atlas/1100')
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
      ['a word', '/atlas/carte', ''],
      ['a path deeper than a year', '/atlas/1200/x', ''],
    ])('reads %s as a year that cannot be read', (_, path, search) => {
      expect(readMapAddress(path, search, '/atlas/').year).toBe('unreadable')
    })

    it.each([
      ['two numbers', '1,2'],
      ['a word', '1,a,0.5'],
      ['an empty part', '1,,0.5'],
      ['a zoom past one', '1,2,1.5'],
      ['an infinity', '1,Infinity,0.5'],
    ])('reads a view of %s as one that cannot be read', (_, view) => {
      expect(readMapAddress('/atlas/1200', `?vue=${view}`, '/atlas/').view).toBe('unreadable')
    })
  })

  describe('unmanaged errors', () => {
    it('refuses to open an atlas with no map at all', () => {
      expect(() => firstYearOf(null, [])).toThrow('no map')
    })
  })

  describe('edge cases', () => {
    it('reads no year off the atlas’s base', () => {
      expect(readMapAddress('/sources/1200', '', '/atlas/').year).toBeNull()
    })

    it('never writes -0', () => {
      expect(mapAddressOf('/atlas/', 1100, { target: [-0.00001, 0, 0], zoom: 0 })).toBe(
        '/atlas/1100?vue=0,0,0'
      )
    })
  })
})
