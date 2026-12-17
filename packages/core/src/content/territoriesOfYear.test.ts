import { describe, expect, it } from 'vitest'

import { territoriesOfYear } from './territoriesOfYear'

import type { ContentCity, ContentLink, ContentTerritory } from '../data/contentFormat'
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
 * A city whose chain names the territories given, holder first — only the chain is read.
 * @param territories - the territories of its chain's titles
 * @returns the city
 */
const city = (territories: number[]): ContentCity =>
  ({
    chain: [
      {
        titles: territories.map((t) => ({ name: `t${String(t)}`, wikidata: null, territory: t })),
        end: 'sovereign',
      },
    ],
  }) as unknown as ContentCity

/**
 * A link between the titles of two territories, each named `t<territory>`.
 * @param vassal - the vassal's territory
 * @param suzerain - the suzerain's territory
 * @param date - when it holds
 * @returns the link
 */
const link = (vassal: number, suzerain: number, date: HistoricalDate): ContentLink => ({
  id: `${String(vassal)}-${String(suzerain)}`,
  vassal: `t${String(vassal)}`,
  suzerain: `t${String(suzerain)}`,
  nature: 'homage',
  date,
  lines: [],
})

/**
 * A year's sheets over territories 1 to 9, each with a title `t<n>`.
 * @param parts - the cities, the links and the territories' own dates
 * @returns the sheets
 */
const sheets = (
  parts: Partial<Pick<YearSheets, 'cities' | 'territories'>> & { links?: ContentLink[] }
): YearSheets => ({
  cities: parts.cities ?? [],
  territories: parts.territories ?? [1, 2, 3, 4, 5, 6, 7, 8, 9].map((id) => territory(id)),
  hierarchy: {
    titles: [1, 2, 3, 4, 5, 6, 7, 8, 9].map((id) => ({
      id: `t${String(id)}`,
      name: `titre ${String(id)}`,
      wikidata: null,
      territory: id,
    })),
    links: parts.links ?? [],
  },
})

describe('territoriesOfYear', () => {
  describe('happy path', () => {
    it('takes every territory a city of the year names in its chain, its holder and the suzerains above it', () => {
      expect(territoriesOfYear(sheets({ cities: [city([3, 2, 1])] }), 1400)).toEqual(
        new Set([1, 2, 3])
      )
    })
  })

  describe('variants', () => {
    it('takes both territories of a link the year covers, a homage too, and none of a link of another year', () => {
      const links = [link(4, 5, between(1390, 1410)), link(6, 7, between(1100, 1120))]
      expect(territoriesOfYear(sheets({ links }), 1400)).toEqual(new Set([4, 5]))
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
    it('leaves out a territory nothing dates — no date of its own, no city, no link of the year', () => {
      expect(territoriesOfYear(sheets({}), 1400).size).toBe(0)
    })

    it('reads a city with no chain, and a chain title with no territory, as naming nothing', () => {
      const bare = { chain: null } as unknown as ContentCity
      const noTerritory = {
        chain: [{ titles: [{ name: 'x', wikidata: null }], end: 'unknown' }],
      } as unknown as ContentCity
      expect(territoriesOfYear(sheets({ cities: [bare, noTerritory] }), 1400).size).toBe(0)
    })
  })
})
