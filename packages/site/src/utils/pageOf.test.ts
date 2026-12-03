import { describe, expect, it } from 'vitest'

import { pageOf } from './pageOf'

describe('pageOf', () => {
  describe('happy path', () => {
    it.each([
      ['/', 'atlas'],
      ['/sources', 'sources'],
      ['/contribuer', 'contribute'],
      ['/a-propos', 'about'],
    ] as const)('gives « %s » to the page « %s »', (path, page) => {
      expect(pageOf(path)).toBe(page)
    })
  })

  describe('variants', () => {
    it('gives a page every path under it: a year’s sources are Sources', () => {
      expect(pageOf('/sources/1100')).toBe('sources')
      expect(pageOf('/sources/oeuvre/sisic-1925')).toBe('sources')
    })

    it('gives a page its own path written with a trailing slash', () => {
      expect(pageOf('/sources/')).toBe('sources')
    })
  })

  describe('managed errors', () => {
    it('gives no page to a path under none of them', () => {
      expect(pageOf('/inconnue')).toBeNull()
    })

    it('gives the legal notice no page of the bar: it is the foot’s alone, the bar underlines none', () => {
      expect(pageOf('/mentions-legales')).toBeNull()
    })
  })

  describe('edge cases', () => {
    it('keeps `/` to the Atlas page alone — a path is not the Atlas page’s because it starts with `/`', () => {
      expect(pageOf('/autre')).toBeNull()
    })

    it('does not take a path that only begins like a page’s for that page', () => {
      expect(pageOf('/sourcesx')).toBeNull()
    })
  })

  // L4: N/A — the router always hands a string.
})
