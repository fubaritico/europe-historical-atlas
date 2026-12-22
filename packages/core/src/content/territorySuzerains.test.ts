import { describe, expect, it } from 'vitest'

import { territorySuzerains } from './territorySuzerains'

import type { ContentAuthorityElement } from '../data/contentFormat'
import type { HistoricalDate } from '../time/historicalDate'

/**
 * A date from one year to another.
 * @param from - the first year
 * @param to - the last
 * @returns the interval
 */
const between = (from: number, to: number): HistoricalDate => ({
  kind: 'interval',
  from: { year: from, month: null, day: null, calendar: null, circa: false, margin: null },
  to: { year: to, month: null, day: null, calendar: null, circa: false, margin: null },
})

/** A running id, so two elements of one territory are two records. */
let next = 0

/**
 * A « sous l'autorité de » element of a territory.
 * @param territory - its territory
 * @param above - the suzerain territory, `sovereign` or `unknown`
 * @param fields - what differs from an effective element of 1090–1110
 * @returns the element
 */
const element = (
  territory: number,
  above: number | 'sovereign' | 'unknown',
  fields: Partial<ContentAuthorityElement> = {}
): ContentAuthorityElement => {
  next += 1
  return {
    id: String(next),
    territory,
    answersTo: typeof above === 'number' ? 'suzerain' : above,
    suzerain: typeof above === 'number' ? above : null,
    nature: 'effective',
    date: between(1090, 1110),
    persons: [],
    lines: [],
    ...fields,
  }
}

describe('territorySuzerains', () => {
  describe('happy path', () => {
    it('gives each vassal territory the territory it is under, at the year', () => {
      const out = territorySuzerains([element(2, 1), element(3, 2)], 1100)
      expect(out).toEqual(
        new Map([
          [2, [1]],
          [3, [2]],
        ])
      )
    })
  })

  describe('variants', () => {
    it('keeps both suzerains of a vassal the sources divide, never one chosen', () => {
      expect(territorySuzerains([element(3, 2), element(3, 1)], 1100).get(3)).toEqual([1, 2])
    })

    // REPO-765, the dev, 2026-12-21: the nature of a bond is a bonus — a homage says a dependence
    it('follows a homage when nothing else is read of the vassal', () => {
      expect(territorySuzerains([element(2, 1, { nature: 'homage' })], 1100).get(2)).toEqual([1])
    })

    it('keeps the effective suzerain and leaves the homage out when the year holds both', () => {
      const out = territorySuzerains([element(3, 1, { nature: 'homage' }), element(3, 2)], 1100)
      expect(out.get(3)).toEqual([2])
    })

    it('keeps two homages of the same year as two readings, never one chosen', () => {
      const homages = [element(3, 1, { nature: 'homage' }), element(3, 2, { nature: 'homage' })]
      expect(territorySuzerains(homages, 1100).get(3)).toEqual([1, 2])
    })

    // « si on sait que le territoire est indépendant, il est indépendant » (the dev, 2026-12-21)
    it('sets at the top a territory an element in force says is sovereign, whatever its homage', () => {
      const out = territorySuzerains(
        [element(2, 1, { nature: 'homage' }), element(2, 'sovereign')],
        1100
      )
      expect(out.has(2)).toBe(false)
    })

    it('sets at the top a territory read sovereign beside an effective suzerain of the same start', () => {
      expect(territorySuzerains([element(2, 1), element(2, 'sovereign')], 1100).has(2)).toBe(false)
    })

    it('follows the element in force, not one that ended or one that has not started', () => {
      const out = territorySuzerains(
        [
          element(2, 1, { date: between(1000, 1050) }),
          element(2, 3, { date: between(1090, 1110) }),
          element(2, 4, { date: between(1200, 1250) }),
        ],
        1100
      )
      expect(out.get(2)).toEqual([3])
    })

    it('gives nothing for an element whose date does not cover the year', () => {
      expect(territorySuzerains([element(2, 1)], 1200).size).toBe(0)
    })

    // `data/territoryChain`: without an end entered, an element lasts until the next of its nature starts
    it('lets an element without an end last until the next of its nature', () => {
      const open = {
        kind: 'instant' as const,
        at: { year: 1050, month: null, day: null, calendar: null, circa: false, margin: null },
      }
      const elements = [
        element(2, 1, { date: open }),
        element(2, 3, { date: { ...open, at: { ...open.at, year: 1150 } } }),
      ]
      expect([
        territorySuzerains(elements, 1100).get(2),
        territorySuzerains(elements, 1200).get(2),
      ]).toEqual([[1], [3]])
    })
  })

  describe('managed errors', () => {
    it('gives nothing for a territory whose only element says it is sovereign', () => {
      expect(territorySuzerains([element(2, 'sovereign')], 1100).size).toBe(0)
    })

    it('gives nothing for a territory of unknown dependence', () => {
      expect(territorySuzerains([element(2, 'unknown')], 1100).size).toBe(0)
    })
  })

  describe('unmanaged errors', () => {
    it('lets through the failure of an element whose id is not a number', () => {
      expect(() => territorySuzerains([element(2, 1, { id: 'x' })], 1100)).toThrow(/not a number/)
    })
  })

  describe('edge cases', () => {
    it('gives nothing for an element under its own territory', () => {
      expect(territorySuzerains([element(4, 4)], 1100).size).toBe(0)
    })

    it('gives nothing for a base without elements — the year 500, 2026-12-16', () => {
      expect(territorySuzerains([], 500).size).toBe(0)
    })
  })
})
