import { describe, expect, it } from 'vitest'

import { landedChanges, plannedAsElements, rechainPlan } from './rechainPlan'
import { chainGaps } from './rechainProof'
import { gapKind, gapsTsv, rechainReport, writtenReport } from './rechainReport'

import type { LinkRow, SheetRow, TitleRow } from './rechainPlan'

/**
 * A date group from one year, to another when given.
 * @param from - the first year
 * @param to - the last, when entered
 * @returns the group
 */
function years(from: number, to?: number) {
  return to === undefined ? { start: { year: from } } : { start: { year: from }, end: { year: to } }
}

/**
 * A title.
 * @param id - its id
 * @param territory - its territory
 * @param person - its person
 * @param date - its dates
 * @param sovereign - ticked « souverain »
 * @returns the title
 */
function title(
  id: number,
  territory: number,
  person: number,
  date: ReturnType<typeof years>,
  sovereign = false
): TitleRow {
  return { id, person, territory, date, sovereign, lines: [] }
}

/**
 * An effective link.
 * @param id - its id
 * @param vassal - the vassal's title
 * @param suzerain - the suzerain's title
 * @param date - its dates
 * @returns the link
 */
function link(
  id: number,
  vassal: number,
  suzerain: number,
  date: ReturnType<typeof years>
): LinkRow {
  return { id, vassal, suzerain, nature: 'effective', date, lines: [{ source: 9, where: 'p. 1' }] }
}

const BRITTANY = 2
const FRANCE = 3

// Two dukes of Brittany under two kings of France, and the kings sovereign: one element under France, one sovereign
const TITLES = [
  title(10, BRITTANY, 100, years(1286, 1305)),
  title(11, BRITTANY, 101, years(1305, 1312)),
  title(20, FRANCE, 200, years(1285, 1314), true),
  title(21, FRANCE, 201, years(1314, 1316), true),
]
const LINKS = [link(1, 10, 20, years(1286, 1305)), link(2, 11, 20, years(1305, 1312))]
const SHEETS: SheetRow[] = [{ id: 500, holderTitle: 11, year: 1310, underAuthorityOf: null }]

describe('rechainPlan', () => {
  describe('happy path', () => {
    it('makes one element of the duchy under France, whatever the number of its dukes', () => {
      const { elements } = rechainPlan(TITLES, LINKS, SHEETS)
      const breton = elements.filter((p) => p.territory === BRITTANY)
      expect(breton).toHaveLength(1)
      expect(breton[0]).toMatchObject({
        answersTo: 'suzerain',
        suzerain: FRANCE,
        persons: [100, 101],
        links: [1, 2],
        date: { start: { year: 1286 }, end: { year: 1312 } },
      })
    })

    it('makes one sovereign element of the kingdom from its two kings ticked « souverain »', () => {
      const french = rechainPlan(TITLES, LINKS, SHEETS).elements.filter(
        (p) => p.territory === FRANCE
      )
      expect(french).toHaveLength(1)
      expect(french[0]).toMatchObject({
        answersTo: 'sovereign',
        persons: [200, 201],
        titles: [20, 21],
      })
    })

    it('puts a sheet under its title’s territory, its person a bonus', () => {
      expect(rechainPlan(TITLES, LINKS, SHEETS).sheets).toEqual([
        { id: 500, territory: BRITTANY, person: 101 },
      ])
    })

    it('keeps the link’s source lines on the element', () => {
      const breton = rechainPlan(TITLES, LINKS, SHEETS).elements.find(
        (p) => p.territory === BRITTANY
      )
      expect(breton?.lines).toHaveLength(2)
    })
  })

  describe('variants', () => {
    it('keeps two elements apart when an interregnum lies between them', () => {
      const links = [link(1, 10, 20, years(1286, 1290)), link(2, 11, 20, years(1300, 1312))]
      expect(
        rechainPlan(TITLES, links, []).elements.filter((p) => p.territory === BRITTANY)
      ).toHaveLength(2)
    })

    it('keeps an element under another suzerain between two under France apart', () => {
      const titles = [...TITLES, title(30, 4, 300, years(1290, 1300), true)]
      const links = [
        link(1, 10, 20, years(1286)),
        link(2, 10, 30, years(1290)),
        link(3, 11, 20, years(1305)),
      ]
      const breton = rechainPlan(titles, links, []).elements.filter((p) => p.territory === BRITTANY)
      expect(breton.map((p) => p.suzerain)).toEqual([FRANCE, 4, FRANCE])
    })

    it('keeps a homage in its own lane', () => {
      const links = [...LINKS, { ...link(3, 10, 20, years(1290)), nature: 'homage' as const }]
      const breton = rechainPlan(TITLES, links, []).elements.filter((p) => p.territory === BRITTANY)
      expect(breton.map((p) => p.nature).sort()).toEqual(['effective', 'homage'])
    })
  })

  describe('managed errors', () => {
    it('leaves out a link of a territory to itself, and lists it', () => {
      const titles = [...TITLES, title(12, BRITTANY, 102, years(1290))]
      const { report, elements } = rechainPlan(titles, [link(7, 10, 12, years(1290))], [])
      expect(report.selfLinks).toEqual([7])
      expect(elements.some((p) => p.links.includes(7))).toBe(false)
    })

    it('lists a link with the same person on both sides, and keeps it', () => {
      const titles = [...TITLES, title(22, FRANCE, 100, years(1286))]
      const { report, elements } = rechainPlan(titles, [link(8, 10, 22, years(1290))], [])
      expect(report.samePerson).toEqual([8])
      expect(elements.some((p) => p.links.includes(8))).toBe(true)
    })

    it('lists a sovereign title whose territory also has a link up', () => {
      const titles = [...TITLES, title(13, BRITTANY, 103, years(1200), true)]
      expect(rechainPlan(titles, LINKS, []).report.sovereignWithSuzerain).toEqual([13])
    })

    it('gives a suzerain nothing covers at the year an « unknown » element, and lists it', () => {
      const { report, elements } = rechainPlan(
        [title(10, BRITTANY, 100, years(1286)), title(20, FRANCE, 200, years(1286))],
        [link(1, 10, 20, years(1286))],
        []
      )
      expect(report.addedUnknown).toEqual([{ territory: FRANCE, year: 1286, why: 'suzerain' }])
      expect(elements.find((p) => p.territory === FRANCE)?.answersTo).toBe('unknown')
    })

    it('gives a sheet’s territory nothing covers at its year an « unknown » element', () => {
      const { report } = rechainPlan(TITLES, LINKS, [
        { id: 501, holderTitle: 10, year: 1250, underAuthorityOf: null },
      ])
      expect(report.addedUnknown).toContainEqual({ territory: BRITTANY, year: 1250, why: 'sheet' })
    })
  })

  describe('unmanaged errors', () => {
    it('leaves out a link whose title is gone, and lists it', () => {
      expect(rechainPlan(TITLES, [link(9, 10, 99, years(1290))], []).report.unreadable).toEqual([
        { kind: 'link', id: 9 },
      ])
    })

    it('leaves a sheet whose title is gone without a territory, and lists it', () => {
      const { report, sheets } = rechainPlan(TITLES, LINKS, [
        { id: 502, holderTitle: 99, year: 1300, underAuthorityOf: null },
      ])
      expect(report.sheetsWithoutTerritory).toEqual([502])
      expect(sheets).toEqual([])
    })
  })

  describe('edge cases', () => {
    it('leaves a sheet already under a territory as it is', () => {
      expect(
        rechainPlan(TITLES, LINKS, [{ id: 503, holderTitle: 11, year: 1310, underAuthorityOf: 7 }])
          .sheets
      ).toEqual([])
    })

    it('covers the later sheets of a territory with the one « unknown » element added for the first', () => {
      const { report } = rechainPlan(TITLES, LINKS, [
        { id: 504, holderTitle: 10, year: 1260, underAuthorityOf: null },
        { id: 505, holderTitle: 10, year: 1250, underAuthorityOf: null },
      ])
      expect(report.addedUnknown.filter((u) => u.territory === BRITTANY)).toEqual([
        { territory: BRITTANY, year: 1250, why: 'sheet' },
      ])
    })
  })
})

describe('rechainProof', () => {
  it('finds no gap where the elements say what the titles said', () => {
    const plan = rechainPlan(TITLES, LINKS, SHEETS)
    expect(chainGaps(TITLES, LINKS, SHEETS, plan.sheets, plannedAsElements(plan.elements))).toEqual(
      []
    )
  })

  it('lists a sheet the elements place where the titles ended « unknown », as « placed »', () => {
    // The link ends in 1290, its element lasts until the next: in 1300 the old chain stops, the new one does not
    const links = [link(1, 10, 20, years(1286, 1290))]
    const sheets = [{ id: 506, holderTitle: 10, year: 1300, underAuthorityOf: null }]
    const plan = rechainPlan(TITLES, [{ ...links[0], date: years(1286) } as LinkRow], sheets)
    const gaps = chainGaps(TITLES, links, sheets, plan.sheets, plannedAsElements(plan.elements))
    expect(gaps).toHaveLength(1)
    expect(gaps[0] === undefined ? null : gapKind(gaps[0])).toBe('placed')
  })
})

describe('rechainReport', () => {
  it('says the counts and the cases to arbitrate, and writes the gaps one per line', () => {
    const plan = rechainPlan(TITLES, LINKS, SHEETS)
    const gap = { sheet: 1, year: 1300, before: ['2 unknown'], after: ['2>3 sovereign'] }
    expect(rechainReport(plan, [gap], 'essai')).toContain('**2 éléments « sous l’autorité de »**')
    expect(rechainReport(plan, [gap], 'essai')).toContain('1 placées')
    expect(gapsTsv([gap]).split('\n')[1]).toBe('1\t1300\tplaced\t2 unknown\t2>3 sovereign')
  })

  it('tells a lost chain, a divided one and another one apart', () => {
    expect(gapKind({ sheet: 1, year: 1, before: ['2>3 sovereign'], after: ['2 unknown'] })).toBe(
      'lost'
    )
    expect(
      gapKind({
        sheet: 1,
        year: 1,
        before: ['2>3 sovereign'],
        after: ['2>3 sovereign', '2>4 sovereign'],
      })
    ).toBe('divided')
    expect(
      gapKind({ sheet: 1, year: 1, before: ['2>3 sovereign'], after: ['2>4 sovereign'] })
    ).toBe('other')
  })
})

describe('landedChanges', () => {
  it('keeps the sheets the base holds under their planned territory, not one put elsewhere', () => {
    const planned = [
      { id: 1, territory: 2, person: null },
      { id: 2, territory: 2, person: null },
    ]
    const read = [
      { id: 1, holderTitle: 10, year: 1300, underAuthorityOf: 2 },
      { id: 2, holderTitle: 10, year: 1300, underAuthorityOf: 7 },
    ]
    expect(landedChanges(planned, read).map((c) => c.id)).toEqual([1])
  })
})

describe('writtenReport', () => {
  it('says what was created, found, refused, and the sheets landed out of those sent', () => {
    const text = writtenReport(
      {
        created: 2,
        found: 1,
        refused: [{ territory: 3, start: 1300, reason: 'boucle' }],
        sheets: 5,
      },
      4
    )
    expect(text).toContain('**2 éléments créés**, 1 déjà là, 1 refusés')
    expect(text).toContain(
      '**4 fiches** sous l’autorité de leur territoire, relues dans la base, sur 5 envoyées'
    )
    expect(text).toContain('- territoire 3, 1300 : boucle')
  })
})
