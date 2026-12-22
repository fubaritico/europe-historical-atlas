import { describe, expect, it } from 'vitest'

import { linksPages, vassalsIndex } from './vassalsIndex'

import type { SuzerainLinks } from './vassalsIndex'
import type { ContentAuthorityElement, ContentTerritory } from '../data/contentFormat'
import type { HistoricalDate } from '../time/historicalDate'

const TERRITORIES: ContentTerritory[] = [
  { id: 1, name: 'royaume de France', wikidata: null },
  { id: 2, name: 'comté de Toulouse', wikidata: null },
  { id: 3, name: 'vicomté de Carcassonne', wikidata: null },
  { id: 4, name: 'couronne d’Aragon', wikidata: null },
]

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
 * A « sous l'autorité de » element.
 * @param id - its id, a number as the CMS's
 * @param territory - its territory
 * @param suzerain - the suzerain's territory, `null` for an element that says it answers to no one
 * @param fields - what differs from an effective element of 1090–1110 without a source
 * @returns the element
 */
const element = (
  id: string,
  territory: number,
  suzerain: number | null,
  fields: Partial<ContentAuthorityElement> = {}
): ContentAuthorityElement => ({
  id,
  territory,
  answersTo: suzerain === null ? 'sovereign' : 'suzerain',
  suzerain,
  nature: 'effective',
  date: between(1090, 1110),
  persons: [],
  lines: [],
  ...fields,
})

/**
 * The index of some elements in 1100, as suzerain and vassals.
 * @param elements - the elements
 * @returns one entry a suzerain: its name, its vassals' names
 */
const outline = (elements: ContentAuthorityElement[]): [string | null, string[]][] =>
  vassalsIndex(elements, TERRITORIES, 1100).map(({ suzerain, links: under }) => [
    suzerain,
    under.map(({ vassal }) => vassal),
  ])

describe('vassalsIndex', () => {
  describe('happy path', () => {
    it('groups the elements in force in the year by the territory answered to, each with its sources', () => {
      const line = { source: '30', where: 'p. 12', quotation: 'hominium fecit', asWritten: null }
      const index = vassalsIndex(
        [
          element('1', 3, 2, { lines: [line], persons: [{ name: 'Raimond', wikidata: null }] }),
          element('2', 2, 1),
        ],
        TERRITORIES,
        1100
      )
      expect(index).toEqual([
        {
          suzerain: 'comté de Toulouse',
          links: [
            {
              id: '1',
              vassal: 'vicomté de Carcassonne',
              persons: ['Raimond'],
              nature: 'effective',
              contested: false,
              lines: [line],
            },
          ],
        },
        {
          suzerain: 'royaume de France',
          links: [
            {
              id: '2',
              vassal: 'comté de Toulouse',
              persons: [],
              nature: 'effective',
              contested: false,
              lines: [],
            },
          ],
        },
      ])
    })
  })

  describe('variants', () => {
    it('leaves out an element that does not hold in the year', () => {
      expect(
        outline([element('1', 2, 1, { date: between(1150, 1200) }), element('2', 3, 2)])
      ).toEqual([['comté de Toulouse', ['vicomté de Carcassonne']]])
    })

    it('orders the suzerains by name, and a suzerain’s vassals by name', () => {
      expect(outline([element('1', 2, 1), element('2', 4, 1), element('3', 3, 2)])).toEqual([
        ['comté de Toulouse', ['vicomté de Carcassonne']],
        ['royaume de France', ['comté de Toulouse', 'couronne d’Aragon']],
      ])
    })

    // Two readings of the sources, both kept: Toulouse under France, and under Aragon.
    it('marks contested the elements of a territory that answers to two suzerains', () => {
      const index = vassalsIndex(
        [element('1', 2, 1), element('2', 2, 4), element('3', 3, 2)],
        TERRITORIES,
        1100
      )
      const marks = index.flatMap(({ links }) => links.map(({ id, contested }) => [id, contested]))
      expect(marks).toEqual([
        ['3', false],
        ['2', true],
        ['1', true],
      ])
    })

    // Review QUAL-001: the contest is of the year — a second suzerain of another year contests nothing in this one.
    it('reads no contest with an element that does not hold in the year', () => {
      const index = vassalsIndex(
        [element('1', 2, 1), element('2', 2, 4, { date: between(1150, 1200) })],
        TERRITORIES,
        1100
      )
      expect(
        index.flatMap(({ links }) => links.map(({ id, contested }) => [id, contested]))
      ).toEqual([['1', false]])
    })

    it('marks contested a territory one source states sovereign and another places under a suzerain', () => {
      const index = vassalsIndex([element('1', 2, 1), element('2', 2, null)], TERRITORIES, 1100)
      expect(index.flatMap(({ links }) => links.map(({ contested }) => contested))).toEqual([
        true,
        true,
      ])
    })

    // The page lists what the sources say, both natures; the chain alone chooses the effective one.
    it('lists the effective subjection uncontested, and the homage beside it', () => {
      const index = vassalsIndex(
        [element('1', 2, 1), element('2', 2, 4, { nature: 'homage' })],
        TERRITORIES,
        1100
      )
      expect(
        index.flatMap(({ links }) => links.map(({ id, contested }) => [id, contested]))
      ).toEqual([
        ['2', false],
        ['1', false],
      ])
    })

    it('lists a homage alone, never contested', () => {
      const index = vassalsIndex(
        [element('1', 2, 1, { nature: 'homage' }), element('2', 2, 4, { nature: 'homage' })],
        TERRITORIES,
        1100
      )
      expect(
        index.flatMap(({ links }) =>
          links.map(({ id, nature, contested }) => [id, nature, contested])
        )
      ).toEqual([
        ['2', 'homage', false],
        ['1', 'homage', false],
      ])
    })

    it('leaves out an element of unknown dependence, which says nothing of who is above', () => {
      expect(
        outline([element('1', 2, null, { answersTo: 'unknown' }), element('2', 3, 2)])
      ).toEqual([['comté de Toulouse', ['vicomté de Carcassonne']]])
    })

    it('names the persons an element holds, as a bonus', () => {
      const persons = [
        { name: 'Raimond IV', wikidata: 'Q1' },
        { name: 'Bertrand', wikidata: null },
      ]
      const [first] = vassalsIndex([element('1', 2, 1, { persons })], TERRITORIES, 1100)
      expect(first?.links[0]?.persons).toEqual(['Raimond IV', 'Bertrand'])
    })

    it('lists last the elements that say a territory answers to no one', () => {
      expect(outline([element('1', 1, null), element('2', 2, 1)])).toEqual([
        ['royaume de France', ['comté de Toulouse']],
        [null, ['royaume de France']],
      ])
    })

    it('reads two elements alike, of two sources, as no contest', () => {
      const index = vassalsIndex([element('1', 2, 1), element('2', 2, 1)], TERRITORIES, 1100)
      expect(index[0]?.links.map(({ id, contested }) => [id, contested])).toEqual([
        ['1', false],
        ['2', false],
      ])
    })
  })

  describe('managed errors', () => {
    it('refuses an element whose territory the register lacks, naming both', () => {
      expect(() => vassalsIndex([element('1', 2, 1)], TERRITORIES.slice(0, 1), 1100)).toThrow(
        'the element 1 names territory 2, which the register lacks'
      )
    })

    it('refuses an element whose suzerain the register lacks', () => {
      expect(() => vassalsIndex([element('1', 1, 2)], TERRITORIES.slice(0, 1), 1100)).toThrow(
        /element 1 names territory 2/
      )
    })
  })

  // L4: N/A — the elements reach it read by `elements.json`'s schema; their id is a text it never parses.

  describe('edge cases', () => {
    it('lists nothing for a year no element covers', () => {
      expect(vassalsIndex([element('1', 2, 1)], TERRITORIES, 1300)).toEqual([])
    })

    it('reads the first and the last year of an element as years it holds', () => {
      const held = [1089, 1090, 1110, 1111].map(
        (year) => vassalsIndex([element('1', 2, 1)], TERRITORIES, year).length
      )
      expect(held).toEqual([0, 1, 1, 0])
    })
  })
})

/**
 * A suzerain with some links, as much as the paging reads of them.
 * @param suzerain - its name
 * @param count - how many links answer to it
 * @returns the group
 */
const group = (suzerain: string | null, count: number): SuzerainLinks => ({
  suzerain,
  links: Array.from({ length: count }, (_, at) => ({
    id: `${String(suzerain)}-${String(at)}`,
    vassal: 'x',
    persons: [],
    nature: 'effective',
    contested: false,
    lines: [],
  })),
})

/**
 * The pages of some groups, as each page's suzerains.
 * @param groups - the groups
 * @param limit - the most links a page holds
 * @returns each page's suzerains
 */
const paged = (groups: SuzerainLinks[], limit: number): (string | null)[][] =>
  linksPages(groups, limit).map((page) => page.groups.map(({ suzerain }) => suzerain))

describe('linksPages', () => {
  describe('happy path', () => {
    it('fills a page with suzerains while their links fit it, and says its range', () => {
      const pages = linksPages([group('Aragon', 2), group('Bavière', 1), group('Castille', 2)], 3)
      expect(pages.map(({ from, to }) => [from, to])).toEqual([
        ['Aragon', 'Bavière'],
        ['Castille', 'Castille'],
      ])
    })
  })

  describe('variants', () => {
    it('gives a suzerain with more links than a page holds a page to itself, whole', () => {
      const groups = [group('Aragon', 1), group('Germanie', 5), group('Venise', 1)]
      expect(paged(groups, 3)).toEqual([['Aragon'], ['Germanie'], ['Venise']])
      expect(linksPages(groups, 3)[1]?.groups[0]?.links).toHaveLength(5)
    })

    it('keeps on one page a year whose links fit it', () => {
      expect(paged([group('Aragon', 1), group(null, 1)], 200)).toEqual([['Aragon', null]])
    })

    it('holds 200 links a page unless told', () => {
      expect(
        linksPages([group('A', 150), group('B', 51)]).map(({ groups }) => groups.length)
      ).toEqual([1, 1])
    })
  })

  describe('managed errors', () => {
    it.each([0, -1, 1.5, Number.NaN])('refuses a page of %s links', (limit) => {
      expect(() => linksPages([group('A', 1)], limit)).toThrow(RangeError)
    })
  })

  describe('edge cases', () => {
    it('gives no page for no link', () => {
      expect(linksPages([])).toEqual([])
    })

    it('says a page of the links that answer to no one by no name', () => {
      expect(linksPages([group(null, 1)], 1)).toEqual([
        { from: null, to: null, groups: [group(null, 1)] },
      ])
    })

    it('loses no link, whatever the cut', () => {
      const groups = [group('A', 3), group('B', 1), group('C', 4), group('D', 2)]
      for (const limit of [1, 2, 3, 5, 200]) {
        const links = linksPages(groups, limit).flatMap((page) =>
          page.groups.flatMap((g) => g.links)
        )
        expect(links).toHaveLength(10)
      }
    })
  })

  // L4: N/A — a paging of groups already built.
})
