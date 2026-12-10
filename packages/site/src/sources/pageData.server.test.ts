// @vitest-environment node
import { rmSync } from 'node:fs'

import { afterAll, describe, expect, it } from 'vitest'

import { citiesPageData, datesPageData, yearPageData } from './pageData.server'
import { writeSampleExport } from './sampleExport'
import { readSourcesData } from './sourcesData.server'

const dirs = [writeSampleExport(), writeSampleExport([1100, 1500])]
afterAll(() => {
  for (const dir of dirs) rmSync(dir, { recursive: true })
})

/** The sample, a page holding two cities: France and Toulouse are split. */
const split = readSourcesData(dirs[0] ?? '', 2)
/** The sample with 1500 online too, every list on one page. */
const twoYears = readSourcesData(dirs[1] ?? '')

describe('datesPageData', () => {
  describe('happy path', () => {
    it('gives a published date its page and its counters, the others none', () => {
      const dates = datesPageData(split).filter(({ state }) => state !== 'to-come')
      expect(dates).toEqual([
        {
          year: 1100,
          state: 'published',
          cities: 6,
          published: {
            path: '/sources/1100',
            counters: { cities: 6, proofs: 4, deductions: 1, sources: 2 },
          },
        },
        { year: 1500, state: 'under-way', cities: 1, published: null },
      ])
    })
  })

  describe('edge cases', () => {
    it('lists a date to come with no city and no page', () => {
      const [first] = datesPageData(split)
      expect(first).toEqual({ year: 100, state: 'to-come', cities: 0, published: null })
    })
  })

  // L2, L3, L4: N/A — one line a date of a stack `core` computed.
})

describe('yearPageData', () => {
  describe('happy path', () => {
    it('lists the sovereigns, the unplaced and the cities without a holder, each with its page', () => {
      const page = yearPageData(split, 1100)
      expect(page?.sovereigns).toEqual([
        { name: 'royaume de France', path: '/sources/1100/villes/royaume-de-france', cities: 4 },
      ])
      expect(page?.unplaced).toEqual([
        {
          name: 'comté de Foix',
          path: '/sources/1100/villes/suzerain-inconnu/comte-de-foix',
          cities: 1,
        },
      ])
      expect(page?.noHolder).toEqual({ path: '/sources/1100/villes/sans-detenteur', cities: 1 })
    })

    it('gives the counters and the number of contradictions', () => {
      const page = yearPageData(split, 1100)
      expect(page?.counters).toEqual({ cities: 6, proofs: 4, deductions: 1, sources: 2 })
      expect(page?.contradictions).toBe(1)
    })

    // Review QUAL-002: documents of the time and scholars' works together, the one that proves most cities first.
    it('lists the first works, documents and scholars’ works together, by the cities they prove', () => {
      const filed = readSourcesData(writeSampleExportKept([1100], { filed: true }))
      expect(yearPageData(filed, 1100)?.works).toEqual([
        { key: '30', title: 'Histoire générale de Languedoc', author: 'Claude Devic', cities: 2 },
        { key: '5', title: 'Vita Ludovici', author: 'Suger', cities: 2 },
      ])
    })

    it('leaves out of the first works a source filed under no kind, and an encyclopaedia', () => {
      expect(yearPageData(split, 1100)?.works).toEqual([])
    })
  })

  describe('variants', () => {
    it('names the years online around it, and none at either end', () => {
      expect([yearPageData(twoYears, 1100)?.before, yearPageData(twoYears, 1100)?.after]).toEqual([
        null,
        1500,
      ])
      expect([yearPageData(twoYears, 1500)?.before, yearPageData(twoYears, 1500)?.after]).toEqual([
        1100,
        null,
      ])
    })

    it('says no city without a holder for a year that has none', () => {
      const none = readSourcesData(writeSampleExportKept([1100, 1200]))
      expect(yearPageData(none, 1200)).toMatchObject({ noHolder: null, sovereigns: [], works: [] })
    })
  })

  describe('managed errors', () => {
    it.each([1500, 1200, Number.NaN])('has no page for %s, whose map is not online', (year) => {
      expect(yearPageData(split, year)).toBeNull()
    })
  })

  // L4, L5: N/A — a year online with no city is `sourcesData`'s case; this reads what it indexed.
})

describe('citiesPageData', () => {
  describe('happy path', () => {
    it('shows a territory: the way back up, its direct vassals, its own cities with their proofs', () => {
      const page = citiesPageData(split, 1100, ['royaume-de-france', 'comte-de-toulouse'])
      expect(page).toMatchObject({
        year: 1100,
        name: 'comté de Toulouse',
        unplaced: false,
        trail: [{ name: 'royaume de France', path: '/sources/1100/villes/royaume-de-france' }],
        vassals: [
          {
            name: 'vicomté de Carcassonne',
            path: '/sources/1100/villes/royaume-de-france/comte-de-toulouse/vicomte-de-carcassonne',
            cities: 1,
          },
        ],
        pages: [],
      })
      expect(page?.cities.map(({ name, testimonies }) => [name.fr, testimonies])).toEqual([
        [
          'Albi',
          [
            {
              author: 'Claude Devic',
              title: 'Histoire générale de Languedoc',
              where: 'p. 12',
              quotation: null,
              deduction: true,
            },
          ],
        ],
        [
          'Toulouse',
          [
            {
              author: 'Claude Devic',
              title: 'Histoire générale de Languedoc',
              where: 'p. 12',
              quotation: 'in comitatu Tolosano',
              deduction: false,
            },
          ],
        ],
      ])
    })
  })

  describe('variants', () => {
    it('shows the cities without a holder under no name and no territory', () => {
      const page = citiesPageData(split, 1100, ['sans-detenteur'])
      expect([page?.name, page?.trail, page?.vassals]).toEqual([null, [], []])
      expect(page?.cities.map(({ name }) => name.fr)).toEqual(['Ys'])
    })

    it('says a head no link places, its page under that segment', () => {
      const page = citiesPageData(split, 1100, ['suzerain-inconnu', 'comte-de-foix'])
      expect([page?.unplaced, page?.name]).toEqual([true, 'comté de Foix'])
    })

    it('names the pages of a list cut by the alphabet, the one shown marked', () => {
      const cut = readSourcesData(dirs[0] ?? '', 1)
      const page = citiesPageData(cut, 1100, ['royaume-de-france', 'comte-de-toulouse', 'page-2'])
      expect(page?.pages).toEqual([
        {
          from: 'Albi',
          to: 'Albi',
          path: '/sources/1100/villes/royaume-de-france/comte-de-toulouse',
          current: false,
        },
        {
          from: 'Toulouse',
          to: 'Toulouse',
          path: '/sources/1100/villes/royaume-de-france/comte-de-toulouse/page-2',
          current: true,
        },
      ])
      expect(page?.cities.map(({ name }) => name.fr)).toEqual(['Toulouse'])
    })

    it('lists no vassal for a territory whose cities fit its own page', () => {
      const whole = readSourcesData(dirs[0] ?? '')
      const page = citiesPageData(whole, 1100, ['royaume-de-france'])
      expect(page?.vassals).toEqual([])
      expect(page?.cities).toHaveLength(4)
    })
  })

  describe('managed errors', () => {
    it('has no page for a year whose map is not online', () => {
      expect(citiesPageData(split, 1500, ['sans-detenteur'])).toBeNull()
    })

    it('has no page for an address that names no list', () => {
      expect(citiesPageData(split, 1100, ['royaume-de-castille'])).toBeNull()
    })
  })

  describe('edge cases', () => {
    it('has no page of cities without a holder for a year that has none', () => {
      const none = readSourcesData(writeSampleExportKept([1100, 1200]))
      expect(citiesPageData(none, 1200, ['sans-detenteur'])).toBeNull()
    })
  })

  // L4: N/A — an index and its sheets of two readings cannot be made through `readSourcesData`.
})

/**
 * Another sample folder, removed after the suite.
 * @param published - the years online
 * @param options - whether its sources are filed under a kind
 * @returns the folder
 */
function writeSampleExportKept(published: readonly number[], options?: { filed: boolean }): string {
  const dir = writeSampleExport(published, options)
  dirs.push(dir)
  return dir
}
