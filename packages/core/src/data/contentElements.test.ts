import { describe, expect, it } from 'vitest'

import { authorityElementOfContent, authorityElementsOfContent } from './contentElements'

import type { ContentAuthorityElement } from './contentFormat'
import type { HistoricalMoment } from '../time/historicalDate'

/**
 * A year as a moment.
 * @param year - the year
 * @returns the moment
 */
const moment = (year: number): HistoricalMoment => ({
  year,
  month: null,
  day: null,
  calendar: null,
  circa: false,
  margin: null,
})

/** The duchy of Brittany under the kingdom of France from 1213, its duke named, read in a work. */
const BRITTANY: ContentAuthorityElement = {
  id: '12',
  territory: 2,
  answersTo: 'suzerain',
  suzerain: 3,
  nature: 'effective',
  date: { kind: 'instant', at: moment(1213) },
  persons: [{ name: 'Pierre Mauclerc', wikidata: 'Q1' }],
  lines: [{ source: '30', where: 'p. 4', quotation: 'dux', asWritten: null }],
}

describe('contentElements', () => {
  describe('happy path', () => {
    it('reads an element of the export as the chain does: its start, no end, its suzerain', () => {
      expect(authorityElementOfContent(BRITTANY)).toEqual({
        id: 12,
        territory: 2,
        answersTo: 'suzerain',
        suzerain: 3,
        nature: 'effective',
        start: moment(1213),
        end: null,
        persons: [],
      })
    })
  })

  describe('variants', () => {
    it('reads an interval as a start and an end entered', () => {
      const read = authorityElementOfContent({
        ...BRITTANY,
        date: { kind: 'interval', from: moment(1213), to: moment(1237) },
      })
      expect([read.start, read.end]).toEqual([moment(1213), moment(1237)])
    })

    it('reads a sovereign element and one of unknown dependence without a suzerain', () => {
      const sovereign = authorityElementOfContent({
        ...BRITTANY,
        answersTo: 'sovereign',
        suzerain: null,
      })
      const unknown = authorityElementOfContent({
        ...BRITTANY,
        answersTo: 'unknown',
        suzerain: null,
      })
      expect([sovereign.answersTo, 'suzerain' in sovereign, unknown.answersTo]).toEqual([
        'sovereign',
        false,
        'unknown',
      ])
    })

    it('keeps the homage as a homage', () => {
      expect(authorityElementOfContent({ ...BRITTANY, nature: 'homage' }).nature).toBe('homage')
    })

    it('reads every element, in the order given', () => {
      const other = { ...BRITTANY, id: '4', territory: 5 }
      expect(authorityElementsOfContent([other, BRITTANY]).map(({ id }) => id)).toEqual([4, 12])
    })
  })

  describe('managed errors', () => {
    it('refuses an element whose id is not a number, naming it', () => {
      expect(() => authorityElementOfContent({ ...BRITTANY, id: 'e12' })).toThrow(
        '[core] element "e12": its id is not a number'
      )
    })

    it('refuses an element under a suzerain it does not name', () => {
      expect(() => authorityElementOfContent({ ...BRITTANY, suzerain: null })).toThrow(
        /element "12": it answers to a suzerain it does not name/
      )
    })
  })

  // L4: N/A — a pure reading of a value the schema of `elements.json` already checked.

  describe('edge cases', () => {
    it('leaves the persons out — a bonus the chain never reads', () => {
      expect(authorityElementOfContent(BRITTANY).persons).toEqual([])
    })

    it('reads no element from an export that carries none', () => {
      expect(authorityElementsOfContent([])).toEqual([])
    })

    it('refuses a decimal id as not a number', () => {
      expect(() => authorityElementOfContent({ ...BRITTANY, id: '1.5' })).toThrow(/not a number/)
    })
  })
})
