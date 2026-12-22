import { describe, expect, it } from 'vitest'

import { territoriesOfYear } from './territoriesOfYear'

import type { ContentAuthorityElement, ContentCity, ContentTerritory } from '../data/contentFormat'
import type { YearSheets } from '../data/yearContentSource'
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

/**
 * A territory of the register.
 * @param id - its number
 * @param dates - its own dates of existence, when it has them
 * @returns the territory
 */
const territory = (id: number, dates: Partial<ContentTerritory> = {}): ContentTerritory => ({
  id,
  name: `territoire ${String(id)}`,
  wikidata: null,
  ...dates,
})

/**
 * A city whose chain names the territories given, its own first — only the chain is read.
 * @param territories - the territories of its chain
 * @returns the city
 */
const city = (territories: number[]): ContentCity =>
  ({
    chain: [
      {
        territories: territories.map((t) => ({
          territory: t,
          name: `t${String(t)}`,
          wikidata: null,
          via: null,
        })),
        end: 'sovereign',
      },
    ],
  }) as unknown as ContentCity

/**
 * A homage of one territory to another — whatever its nature, an element in force names both.
 * @param territory - the vassal's territory
 * @param suzerain - the suzerain's territory, or `sovereign`
 * @param date - when it holds
 * @param id - its id
 * @returns the element
 */
const element = (
  territory: number,
  suzerain: number | 'sovereign',
  date: HistoricalDate,
  id: string
): ContentAuthorityElement => ({
  id,
  territory,
  answersTo: suzerain === 'sovereign' ? 'sovereign' : 'suzerain',
  suzerain: suzerain === 'sovereign' ? null : suzerain,
  nature: 'homage',
  date,
  persons: [],
  lines: [],
})

/**
 * A year's sheets over territories 1 to 9.
 * @param parts - the cities, the elements and the territories' own dates
 * @returns the sheets
 */
const sheets = (
  parts: Partial<Pick<YearSheets, 'cities' | 'territories' | 'elements'>>
): YearSheets => ({
  cities: parts.cities ?? [],
  territories: parts.territories ?? [1, 2, 3, 4, 5, 6, 7, 8, 9].map((id) => territory(id)),
  elements: parts.elements ?? [],
})

describe('territoriesOfYear', () => {
  describe('happy path', () => {
    it('takes every territory a city of the year names in its chain, its own and those above it', () => {
      expect(territoriesOfYear(sheets({ cities: [city([3, 2, 1])] }), 1400)).toEqual(
        new Set([1, 2, 3])
      )
    })
  })

  describe('variants', () => {
    it('takes both territories of an element in force, a homage too, and none of an element of another year', () => {
      const elements = [
        element(4, 5, between(1390, 1410), '1'),
        element(6, 7, between(1100, 1120), '2'),
      ]
      expect(territoriesOfYear(sheets({ elements }), 1400)).toEqual(new Set([4, 5]))
    })

    it('takes a territory an element in force says is sovereign', () => {
      const elements = [element(3, 'sovereign', between(1390, 1410), '1')]
      expect(territoriesOfYear(sheets({ elements }), 1400)).toEqual(new Set([3]))
    })

    it('takes a people with no city and no title by its own dates — the tribes of 500', () => {
      const territories = [
        territory(8, { existsFrom: 450, existsTo: 568 }),
        territory(9, { existsFrom: 1200, existsTo: null }),
      ]
      expect(territoriesOfYear(sheets({ territories }), 500)).toEqual(new Set([8]))
      expect(territoriesOfYear(sheets({ territories }), 1400)).toEqual(new Set([9]))
    })
  })

  describe('edge cases', () => {
    it('leaves out a territory nothing dates — no date of its own, no city, no element of the year', () => {
      expect(territoriesOfYear(sheets({}), 1400).size).toBe(0)
    })

    it('reads a city with no chain as naming nothing', () => {
      const bare = { chain: null } as unknown as ContentCity
      expect(territoriesOfYear(sheets({ cities: [bare] }), 1400).size).toBe(0)
    })
  })
})
