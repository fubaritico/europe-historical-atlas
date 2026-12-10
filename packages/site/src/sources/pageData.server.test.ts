// @vitest-environment node
import { rmSync } from 'node:fs'

import { afterAll, describe, expect, it } from 'vitest'

import {
  citiesPageData,
  contradictionsPageData,
  datesPageData,
  vassalsPageData,
  worksPageData,
  yearPageData,
} from './pageData.server'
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

    it('gives the counters, the number of contradictions and of links', () => {
      const page = yearPageData(split, 1100)
      expect(page?.counters).toEqual({ cities: 6, proofs: 4, deductions: 1, sources: 2 })
      expect([page?.contradictions, page?.links]).toEqual([1, 2])
    })

    // Review QUAL-002: documents of the time and scholars' works together, the one that proves most cities first.
    it('lists the first works, documents and scholars’ works together, by the cities they prove', () => {
      const filed = readSourcesData(writeSampleExportKept([1100], { filed: true }))
      expect(yearPageData(filed, 1100)?.works).toEqual([
        {
          key: '30',
          path: '/sources/oeuvre/devic',
          title: 'Histoire générale de Languedoc',
          author: 'Claude Devic',
          cities: 2,
        },
        {
          key: '5',
          path: '/sources/oeuvre/suger',
          title: 'Vita Ludovici',
          author: 'Suger',
          cities: 2,
        },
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

describe('worksPageData', () => {
  describe('happy path', () => {
    it('lists each section’s works with what they prove, and counts the head', () => {
      const filed = readSourcesData(writeSampleExportKept([1100], { filed: true }))
      const page = worksPageData(filed, 1100)
      expect(page?.head).toBe(2)
      expect(page?.sections.primary).toEqual([
        {
          key: '5',
          path: '/sources/oeuvre/suger',
          title: 'Vita Ludovici',
          author: 'Suger',
          editionYear: null,
          url: null,
          named: 1,
          cities: 2,
          head: true,
        },
      ])
      expect(page?.sections.scholarly.map(({ key, cities, head }) => [key, cities, head])).toEqual([
        ['30', 2, true],
      ])
    })
  })

  describe('variants', () => {
    it('lists apart the sources filed under no kind, none of them of the head', () => {
      const page = worksPageData(split, 1100)
      expect(page?.head).toBe(0)
      expect(page?.sections.unfiled.map(({ key, head }) => [key, head])).toEqual([
        ['30', false],
        ['5', false],
      ])
    })
  })

  describe('managed errors', () => {
    it('has no page for a year whose map is not online', () => {
      expect(worksPageData(split, 1500)).toBeNull()
    })
  })

  describe('edge cases', () => {
    it('lists no work for a year with no city', () => {
      const none = readSourcesData(writeSampleExportKept([1100, 1200]))
      expect(worksPageData(none, 1200)).toEqual({
        year: 1200,
        head: 0,
        sections: { primary: [], scholarly: [], tertiary: [], unfiled: [] },
      })
    })
  })

  // L4: N/A — a testimony naming a source the register lacks stops `worksIndex`, tested in core.
})

describe('contradictionsPageData', () => {
  describe('happy path', () => {
    it('lists a city two sources give to two holders, each reading with its sources named', () => {
      expect(contradictionsPageData(split, 1100)).toEqual({
        year: 1100,
        pages: [],
        cities: [
          {
            id: '4',
            name: 'Carcassonne',
            path: '/sources/1100/villes/royaume-de-france/comte-de-toulouse/vicomte-de-carcassonne#carcassonne-4',
            readings: [
              {
                holder: 'Carcassonne',
                sources: [{ author: 'Claude Devic', title: 'Histoire générale de Languedoc' }],
              },
              { holder: 'Toulouse', sources: [{ author: 'Suger', title: 'Vita Ludovici' }] },
            ],
          },
        ],
      })
    })
  })

  describe('variants', () => {
    it('links the city where it is listed, whatever the split', () => {
      const whole = readSourcesData(dirs[0] ?? '')
      expect(contradictionsPageData(whole, 1100)?.cities[0]?.path).toBe(
        '/sources/1100/villes/royaume-de-france#carcassonne-4'
      )
    })
  })

  describe('managed errors', () => {
    it('has no page for a year whose map is not online', () => {
      expect(contradictionsPageData(split, 1500)).toBeNull()
    })

    it.each([0, 2, 1.5])('has no page %s of a list of one page', (page) => {
      expect(contradictionsPageData(split, 1100, page)).toBeNull()
    })
  })

  describe('edge cases', () => {
    it('lists no city for a year without a contradiction', () => {
      const none = readSourcesData(writeSampleExportKept([1100, 1200]))
      expect(contradictionsPageData(none, 1200)).toEqual({ year: 1200, pages: [], cities: [] })
    })
  })

  // An index and its sheets of two readings: never made by `readSourcesData`, so handed here as they would be.
  describe('unmanaged errors', () => {
    it('refuses a contradicted city whose sheet the year lacks, naming it', () => {
      const real = split.year(1100)
      const drifted = { ...split, year: () => ({ ...real, sheets: new Map() }) }
      expect(() => contradictionsPageData(drifted, 1100)).toThrow(
        'the index names the city sheet 4, which no page of the year lists'
      )
    })

    it('refuses a reading that names a source its sheet lacks, naming both', () => {
      const real = split.year(1100)
      const sheet = real.sheets.get('4')
      const sheets = new Map(real.sheets).set('4', { ...sheet, testimonies: [] } as never)
      const drifted = { ...split, year: () => ({ ...real, sheets }) }
      expect(() => contradictionsPageData(drifted, 1100)).toThrow(
        'city sheet 4: a reading names the source 30, which its sheet lacks'
      )
    })

    it('refuses a line of cities whose sheet the year lacks', () => {
      const real = split.year(1100)
      const drifted = { ...split, year: () => ({ ...real, sheets: new Map() }) }
      expect(() => citiesPageData(drifted, 1100, ['sans-detenteur'])).toThrow(
        'the index names the city sheet 6, which the year lacks'
      )
    })
  })
})

describe('vassalsPageData', () => {
  describe('happy path', () => {
    it('lists each link under the territory answered to, its sources named', () => {
      expect(vassalsPageData(readSourcesData(dirs[0] ?? ''), 1100)).toEqual({
        year: 1100,
        pages: [],
        groups: [
          {
            suzerain: 'comté de Toulouse',
            links: [
              {
                id: '1',
                vassal: 'vicomté de Carcassonne',
                vassalTitle: 'titre 3',
                homage: false,
                contested: false,
                proofs: [
                  {
                    author: 'Claude Devic',
                    title: 'Histoire générale de Languedoc',
                    where: 'p. 40',
                    quotation: 'hominium fecit',
                    asWritten: null,
                  },
                ],
              },
            ],
          },
          {
            suzerain: 'royaume de France',
            links: [
              {
                id: '2',
                vassal: 'comté de Toulouse',
                vassalTitle: 'titre 2',
                homage: true,
                contested: false,
                proofs: [],
              },
            ],
          },
        ],
      })
    })
  })

  describe('managed errors', () => {
    it('has no page for a year whose map is not online', () => {
      expect(vassalsPageData(split, 1500)).toBeNull()
    })

    it.each([0, 3, 1.5, Number.NaN])('has no page %s of two', (page) => {
      expect(vassalsPageData(readSourcesData(dirs[0] ?? '', 1), 1100, page)).toBeNull()
    })

    // A page holding one link: the year's two links are two pages, each named by its suzerain.
    it('cuts the year’s links into pages, the one shown marked, each with its own links', () => {
      const second = vassalsPageData(readSourcesData(dirs[0] ?? '', 1), 1100, 2)
      expect(second?.pages.map(({ from, path, current }) => [from, path, current])).toEqual([
        ['comté de Toulouse', '/sources/1100/vassaux', false],
        ['royaume de France', '/sources/1100/vassaux/page-2', true],
      ])
      expect(second?.groups.map(({ suzerain }) => suzerain)).toEqual(['royaume de France'])
    })
  })

  describe('edge cases', () => {
    it('lists no link for a year none covers', () => {
      const later = readSourcesData(writeSampleExportKept([1100, 1500]))
      expect(vassalsPageData(later, 1500)).toEqual({ year: 1500, pages: [], groups: [] })
    })
  })

  // L2: N/A — the marks are `vassalsIndex`'s, tested in core. L4: N/A — a line naming a source the register lacks
  // stops the reading (`parseContentLinks`), before any page.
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
