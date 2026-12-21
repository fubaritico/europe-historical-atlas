import { describe, expect, it } from 'vitest'

import { chainRegister, contentChain } from './toContentChain'
import { toContentHierarchy } from './toContentLinks'

import type { DocTitle } from './toContentChain'
import type { DocLink } from './toContentLinks'

/**
 * A date group from one year to another.
 * @param from - the first year
 * @param to - the last
 * @returns the group
 */
function span(from: number, to: number) {
  return { start: { year: from }, end: { year: to } }
}

/** Nantes in 1100: the count, the duke, the king — and a title no link names. */
const TITLES: DocTitle[] = [
  {
    id: 10,
    label: 'Mathias II — comté de Nantes',
    territory: { id: 1, name: 'comté de Nantes', wikidata: 'Q1', kind: 'county' },
  },
  {
    id: 20,
    label: 'Alain IV — duché de Bretagne',
    territory: { id: 2, name: 'duché de Bretagne', wikidata: 'Q2' },
  },
  {
    id: 30,
    label: 'Philippe Ier — royaume de France',
    territory: { id: 3, name: 'royaume de France', wikidata: null },
  },
  {
    id: 40,
    label: 'Guillaume — comté de Poitou',
    territory: { id: 4, name: 'comté de Poitou', wikidata: null },
  },
]

/** The count to the duke, read in a chronicle; the duke's homage to the king, entered before its source. */
const COUNT_TO_DUKE: DocLink = {
  id: 1,
  vassal: 10,
  nature: 'effective',
  answersTo: 'suzerain',
  suzerain: 20,
  date: span(1084, 1103),
  lines: [
    { source: 7, where: 'p. 212', quotation: 'comes Namnetensis', asWritten: 'Mathias comes' },
    { source: { id: 8 }, where: '', quotation: null },
  ],
}

const DUKE_TO_KING: DocLink = {
  id: 2,
  vassal: 20,
  nature: 'homage',
  answersTo: 'suzerain',
  suzerain: 30,
  date: span(1084, 1112),
}

const SOURCES = new Set(['7', '8'])

/** The king's title ticked « souverain » from 1060 to 1108, the others as they are. */
const kingSovereign = (title: DocTitle): DocTitle =>
  title.id === 30 ? { ...title, sovereign: true, date: span(1060, 1108) } : title

/**
 * The hierarchy of some links, over the titles of Nantes.
 * @param links - the links
 * @returns what the export writes of them
 */
const written = (links: readonly DocLink[]) =>
  toContentHierarchy(chainRegister(TITLES, links), links, SOURCES)

describe('toContentHierarchy', () => {
  describe('happy path', () => {
    it('writes a link with its titles by id, its nature, its date and its source lines', () => {
      expect(written([COUNT_TO_DUKE]).links).toMatchObject([
        {
          id: '1',
          vassal: '10',
          suzerain: '20',
          nature: 'effective',
          date: { kind: 'interval', from: { year: 1084 }, to: { year: 1103 } },
          lines: [
            {
              source: '7',
              where: 'p. 212',
              quotation: 'comes Namnetensis',
              asWritten: 'Mathias comes',
            },
            { source: '8', where: null, quotation: null, asWritten: null },
          ],
        },
      ])
    })

    it('lists the titles the links name, and no other', () => {
      expect(written([COUNT_TO_DUKE]).titles).toEqual([
        {
          id: '10',
          name: 'Mathias II — comté de Nantes',
          wikidata: 'Q1',
          territory: 1,
          kind: 'county',
        },
        { id: '20', name: 'Alain IV — duché de Bretagne', wikidata: 'Q2', territory: 2 },
      ])
    })

    it('lists a title ticked « souverain » with its dates, even when no link names it (REPO-765)', () => {
      const titles = TITLES.map(kingSovereign)
      const out = toContentHierarchy(
        chainRegister(titles, [COUNT_TO_DUKE]),
        [COUNT_TO_DUKE],
        SOURCES
      )
      expect(out.titles.find(({ id }) => id === '30')).toMatchObject({
        id: '30',
        sovereign: { kind: 'interval', from: { year: 1060 }, to: { year: 1108 } },
      })
      expect(out.titles.find(({ id }) => id === '10')).not.toHaveProperty('sovereign')
    })

    it('never writes the sovereignty into a city’s chain, whose titles stay as they were', () => {
      const titles = TITLES.filter(({ id }) => id !== 40).map(kingSovereign)
      const links = [COUNT_TO_DUKE, { ...DUKE_TO_KING, nature: 'effective' }]
      const [reading] = contentChain(chainRegister(titles, links), 10, 1100, 'sheet 1') ?? []
      expect(reading?.titles.some((title) => 'sovereign' in title)).toBe(false)
    })

    // What ties a page's step to its proof: the chain's titles carry the ids the links name.
    it('names its titles by the ids a city’s chain carries', () => {
      const links = [COUNT_TO_DUKE, { ...DUKE_TO_KING, nature: 'effective' }]
      const [reading] = contentChain(chainRegister(TITLES, links), 10, 1100, 'sheet 1') ?? []
      const steps = written(links).links.map(({ vassal, suzerain }) => [vassal, suzerain])
      expect(reading?.titles.map(({ id }) => id)).toEqual(['10', '20', '30'])
      expect(steps).toEqual([
        ['10', '20'],
        ['20', '30'],
      ])
    })
  })

  describe('variants', () => {
    // CMS-620: the map does not follow a homage, a page of sources still shows it.
    it('writes a homage the chains do not follow, its nature said, with no line when none is entered', () => {
      const [link] = written([DUKE_TO_KING]).links
      expect([link?.nature, link?.lines]).toEqual(['homage', []])
    })

    it('writes a link a source says answers to no one, its suzerain null', () => {
      const sovereign: DocLink = { ...DUKE_TO_KING, answersTo: 'no-one', suzerain: null }
      const { links, titles } = written([sovereign])
      expect(links[0]?.suzerain).toBeNull()
      expect(titles.map(({ id }) => id)).toEqual(['20'])
    })

    it('reads a title handed resolved as by its id', () => {
      const [link] = written([{ ...COUNT_TO_DUKE, vassal: { id: 10 }, suzerain: { id: 20 } }]).links
      expect([link?.vassal, link?.suzerain]).toEqual(['10', '20'])
    })
  })

  // A link written with a hole would pass for a link read: each stops the export and names the link.
  describe('managed errors', () => {
    it.each([
      ['no vassal', { ...COUNT_TO_DUKE, vassal: null }, 'hierarchy link 1: no vassal'],
      ['no suzerain', { ...COUNT_TO_DUKE, suzerain: null }, 'hierarchy link 1: no suzerain'],
      ['a title not read', { ...COUNT_TO_DUKE, suzerain: 99 }, 'it names title 99'],
      ['an unknown nature', { ...COUNT_TO_DUKE, nature: 'alliance' }, 'its nature "alliance"'],
      ['no date', { ...COUNT_TO_DUKE, date: null }, 'hierarchy link 1: no date'],
      [
        'a line without its source',
        { ...COUNT_TO_DUKE, lines: [{ source: null }] },
        'a source line names no source',
      ],
      [
        'a line naming a source not read',
        { ...COUNT_TO_DUKE, lines: [{ source: 99 }] },
        'names source 99, which the export did not read',
      ],
    ])('refuses a link with %s', (_what, link, message) => {
      expect(() => written([link as DocLink])).toThrow(message)
    })

    it('refuses a link whose date cannot be read, saying why', () => {
      const reversed = { ...COUNT_TO_DUKE, date: span(1103, 1084) }
      expect(() => written([reversed])).toThrow(/^\[CMS\] hierarchy link 1: /)
    })
  })

  describe('unmanaged errors', () => {
    it('refuses a link stored without its nature', () => {
      const { nature: _gone, ...bare } = COUNT_TO_DUKE
      expect(() => written([bare])).toThrow('its nature "undefined"')
    })
  })

  describe('edge cases', () => {
    it('writes nothing for a base without a link', () => {
      expect(written([])).toEqual({ titles: [], links: [] })
    })

    it('lists a title once when several links name it', () => {
      const { titles } = written([COUNT_TO_DUKE, DUKE_TO_KING])
      expect(titles.map(({ id }) => id)).toEqual(['10', '20', '30'])
    })
  })
})
