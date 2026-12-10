import { describe, expect, it } from 'vitest'

import { linksPages, vassalsIndex } from './vassalsIndex'

import type { SuzerainLinks } from './vassalsIndex'
import type { ContentHierarchy, ContentLink, ContentTerritory } from '../data/contentFormat'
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
 * A link between two titles, each named `t<territory>`.
 * @param id - its id
 * @param vassal - the vassal's territory
 * @param suzerain - the suzerain's territory, `null` for a link that answers to no one
 * @param fields - what differs from an effective link of 1090–1110 without a source
 * @returns the link
 */
const link = (
  id: string,
  vassal: number,
  suzerain: number | null,
  fields: Partial<ContentLink> = {}
): ContentLink => ({
  id,
  vassal: `t${String(vassal)}`,
  suzerain: suzerain === null ? null : `t${String(suzerain)}`,
  nature: 'effective',
  date: between(1090, 1110),
  lines: [],
  ...fields,
})

/**
 * A hierarchy over the four territories, a title each.
 * @param links - its links
 * @returns the hierarchy
 */
const hierarchy = (links: ContentLink[]): ContentHierarchy => ({
  titles: TERRITORIES.map(({ id }) => ({
    id: `t${String(id)}`,
    name: `titre ${String(id)}, 1100`,
    wikidata: null,
    territory: id,
  })),
  links,
})

/**
 * The index of some links in 1100, as suzerain and vassals.
 * @param links - the links
 * @returns one entry a suzerain: its name, its vassals' names
 */
const outline = (links: ContentLink[]): [string | null, string[]][] =>
  vassalsIndex(hierarchy(links), TERRITORIES, 1100).map(({ suzerain, links: under }) => [
    suzerain,
    under.map(({ vassal }) => vassal),
  ])

describe('vassalsIndex', () => {
  describe('happy path', () => {
    it('groups the links of the year by the territory answered to, each with its sources', () => {
      const line = { source: '30', where: 'p. 12', quotation: 'hominium fecit', asWritten: null }
      const index = vassalsIndex(
        hierarchy([link('1', 3, 2, { lines: [line] }), link('2', 2, 1)]),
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
              vassalTitle: 'titre 3, 1100',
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
              vassalTitle: 'titre 2, 1100',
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
    it('leaves out a link that does not hold in the year', () => {
      expect(outline([link('1', 2, 1, { date: between(1150, 1200) }), link('2', 3, 2)])).toEqual([
        ['comté de Toulouse', ['vicomté de Carcassonne']],
      ])
    })

    it('orders the suzerains by name, and a suzerain’s vassals by name', () => {
      expect(outline([link('1', 2, 1), link('2', 4, 1), link('3', 3, 2)])).toEqual([
        ['comté de Toulouse', ['vicomté de Carcassonne']],
        ['royaume de France', ['comté de Toulouse', 'couronne d’Aragon']],
      ])
    })

    // Two readings of the sources, both kept: Toulouse under France, and under Aragon.
    it('marks contested the links of a vassal that answers to two suzerains', () => {
      const index = vassalsIndex(
        hierarchy([link('1', 2, 1), link('2', 2, 4), link('3', 3, 2)]),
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
    it('reads no contest with a link that does not hold in the year', () => {
      const index = vassalsIndex(
        hierarchy([link('1', 2, 1), link('2', 2, 4, { date: between(1150, 1200) })]),
        TERRITORIES,
        1100
      )
      expect(
        index.flatMap(({ links }) => links.map(({ id, contested }) => [id, contested]))
      ).toEqual([['1', false]])
    })

    it('marks contested a title one source states sovereign and another places under a suzerain', () => {
      const index = vassalsIndex(
        hierarchy([link('1', 2, 1), link('2', 2, null)]),
        TERRITORIES,
        1100
      )
      expect(index.flatMap(({ links }) => links.map(({ contested }) => contested))).toEqual([
        true,
        true,
      ])
    })

    it('reads no contest between an effective subjection and a homage alone', () => {
      const index = vassalsIndex(
        hierarchy([link('1', 2, 1), link('2', 2, 4, { nature: 'homage' })]),
        TERRITORIES,
        1100
      )
      expect(index.flatMap(({ links }) => links.map(({ contested }) => contested))).toEqual([
        false,
        false,
      ])
    })

    it('lists last the links a source states answer to no one', () => {
      expect(outline([link('1', 1, null), link('2', 2, 1)])).toEqual([
        ['royaume de France', ['comté de Toulouse']],
        [null, ['royaume de France']],
      ])
    })

    it('reads two links alike, of two sources, as no contest', () => {
      const index = vassalsIndex(hierarchy([link('1', 2, 1), link('2', 2, 1)]), TERRITORIES, 1100)
      expect(index[0]?.links.map(({ id, contested }) => [id, contested])).toEqual([
        ['1', false],
        ['2', false],
      ])
    })
  })

  describe('managed errors', () => {
    it('refuses a link naming a title the hierarchy lacks, naming both', () => {
      const lost = { ...hierarchy([link('7', 2, 1)]), titles: [] }
      expect(() => vassalsIndex(lost, TERRITORIES, 1100)).toThrow(
        'the link 7 names the title t2, which the hierarchy lacks'
      )
    })

    it('refuses a title that holds a territory the register lacks', () => {
      expect(() =>
        vassalsIndex(hierarchy([link('1', 2, 1)]), TERRITORIES.slice(0, 1), 1100)
      ).toThrow(/title t2 .* territory 2, which the register lacks/)
    })
  })

  describe('unmanaged errors', () => {
    it('refuses a title that carries no territory', () => {
      const bare: ContentHierarchy = {
        titles: [
          { id: 't1', name: 'roi', wikidata: null },
          { id: 't2', name: 'comte', wikidata: null },
        ],
        links: [link('1', 2, 1)],
      }
      expect(() => vassalsIndex(bare, TERRITORIES, 1100)).toThrow(
        /holds territory undefined, which the register lacks/
      )
    })
  })

  describe('edge cases', () => {
    it('lists nothing for a year no link covers', () => {
      expect(vassalsIndex(hierarchy([link('1', 2, 1)]), TERRITORIES, 1300)).toEqual([])
    })

    it('reads the first and the last year of a link as years it holds', () => {
      const held = [1089, 1090, 1110, 1111].map(
        (year) => vassalsIndex(hierarchy([link('1', 2, 1)]), TERRITORIES, year).length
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
    vassalTitle: 'x',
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
