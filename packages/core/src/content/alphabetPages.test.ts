import { describe, expect, it } from 'vitest'

import { PAGE_LIMIT, alphabetPages } from './alphabetPages'

/**
 * The pages of some names, as their lines.
 * @param names - the names, in any order
 * @param limit - the most lines a page holds
 * @returns each page's lines
 */
const paged = (names: readonly string[], limit: number): string[][] =>
  alphabetPages(names, (name) => name, limit).map(({ items }) => [...items])

describe('alphabetPages', () => {
  describe('happy path', () => {
    it('keeps a list within the limit as one page, sorted, saying its range', () => {
      expect(alphabetPages(['Knin', 'Aix', 'Zadar'], (name) => name, 3)).toEqual([
        { from: 'Aix', to: 'Zadar', items: ['Aix', 'Knin', 'Zadar'] },
      ])
    })

    it('cuts a longer list where the letter changes', () => {
      expect(paged(['Aix', 'Albi', 'Bar', 'Bari', 'Caen'], 3)).toEqual([
        ['Aix', 'Albi'],
        ['Bar', 'Bari', 'Caen'],
      ])
    })
  })

  describe('variants', () => {
    it('sorts as French does: an accent or a capital parts no two names', () => {
      expect(paged(['Évreux', 'eu', 'Elne', 'Zadar'], 10)).toEqual([
        ['Elne', 'eu', 'Évreux', 'Zadar'],
      ])
    })

    it('files an accented initial with its letter', () => {
      expect(paged(['Aix', 'Albi', 'Elne', 'Évreux', 'Foix'], 3)).toEqual([
        ['Aix', 'Albi'],
        ['Elne', 'Évreux', 'Foix'],
      ])
    })

    it('holds 200 lines a page unless told', () => {
      const names = Array.from({ length: 401 }, (_, at) => `A${String(at).padStart(3, '0')}`)
      expect(PAGE_LIMIT).toBe(200)
      expect(alphabetPages(names, (name) => name).map(({ items }) => items.length)).toEqual([
        200, 200, 1,
      ])
    })
  })

  describe('managed errors', () => {
    it.each([0, -1, 2.5, Number.NaN])('refuses a page of %s lines', (limit) => {
      expect(() => alphabetPages(['Aix'], (name) => name, limit)).toThrow(RangeError)
    })
  })

  describe('unmanaged errors', () => {
    it('pages names that are empty or alike, losing none', () => {
      expect(paged(['', 'Aix', '', 'Aix'], 2)).toEqual([
        ['', ''],
        ['Aix', 'Aix'],
      ])
    })
  })

  describe('edge cases', () => {
    it('gives no page for an empty list', () => {
      expect(alphabetPages([], (name: string) => name)).toEqual([])
    })

    // A letter that fills more than a page is cut in two: nothing is left out for the sake of a clean range.
    it('cuts a letter in two when it fills more than a page', () => {
      expect(paged(['Aa', 'Ab', 'Ac', 'Ad', 'Ae'], 2)).toEqual([['Aa', 'Ab'], ['Ac', 'Ad'], ['Ae']])
    })

    it('lists every line once, whatever the cut', () => {
      const names = ['Bar', 'Aix', 'Caen', 'Albi', 'Bari', 'Agde', 'Dax']
      expect(paged(names, 3).flat()).toEqual([...names].sort())
    })
  })
})
