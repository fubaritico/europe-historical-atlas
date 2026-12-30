import { describe, expect, it } from 'vitest'

import {
  authorityElementIndex,
  colourInForce,
  elementsInForce,
  lastYearInForce,
  territoryChain,
  territoryPaths,
} from './territoryChain'

import type { LinkNature } from './linkNature'
import type { AuthorityElement, TerritoryChainNode } from './territoryChain'
import type { HistoricalMoment } from '../time/historicalDate'

/**
 * A year as a moment.
 * @param year - the year
 * @returns the moment
 */
function moment(year: number): HistoricalMoment {
  return { year, month: null, day: null, calendar: null, circa: false, margin: null }
}

let nextId = 1

/** What a test element may say beyond its territory and its start. */
interface ElementOptions {
  /** The suzerain territory; absent → sovereign, unless `unknown`. */
  readonly under?: number
  /** No reading says what is above. */
  readonly unknown?: true
  /** The end entered. */
  readonly end?: number
  /** The bond; effective by default. */
  readonly nature?: LinkNature
  /** Proposed by a map, to be checked. */
  readonly proposed?: true
}

/**
 * An “under the authority of” element.
 * @param territory - the territory it is of
 * @param start - its start year
 * @param options - its suzerain, its end, its nature
 * @returns the element
 */
function element(territory: number, start: number, options: ElementOptions = {}): AuthorityElement {
  const base = {
    id: nextId++,
    territory,
    nature: options.nature ?? 'effective',
    start: moment(start),
    end: options.end === undefined ? null : moment(options.end),
    persons: [],
    ...(options.proposed === undefined ? {} : { proposed: options.proposed }),
  }
  if (options.under !== undefined)
    return { ...base, answersTo: 'suzerain', suzerain: options.under }
  return { ...base, answersTo: options.unknown === true ? 'unknown' : 'sovereign' }
}

const NANTES_COUNTY = 1
const BRITTANY = 2
const FRANCE = 3
const ENGLAND = 4
const BURGUNDY = 5
const LORDSHIP = 6

// The duchy of Brittany sovereign, then under the kingdom of France — two elements, whatever the number of its dukes
const BRETON: AuthorityElement[] = [
  element(BRITTANY, 900),
  element(BRITTANY, 1213, { under: FRANCE }),
  element(FRANCE, 987),
]

/**
 * The paths of a chain, as territories and an end.
 * @param chain - the chain
 * @returns each path, written « 2>3 sovereign »
 */
function readPaths(chain: TerritoryChainNode): string[] {
  return territoryPaths(chain).map((path) => `${path.territories.join('>')} ${path.end}`)
}

describe('territoryChain', () => {
  describe('happy path', () => {
    it('climbs from the duchy of Brittany to the kingdom of France, sovereign, in 1400', () => {
      const chain = territoryChain(authorityElementIndex(BRETON), BRITTANY, 1400)
      expect(readPaths(chain)).toEqual(['2>3 sovereign'])
    })

    it('reads the first element before the second starts: Brittany sovereign in 1100', () => {
      expect(readPaths(territoryChain(authorityElementIndex(BRETON), BRITTANY, 1100))).toEqual([
        '2 sovereign',
      ])
    })

    it('names the element each step came by', () => {
      const index = authorityElementIndex(BRETON)
      const chain = territoryChain(index, BRITTANY, 1400)
      expect(chain.via).toBeNull()
      expect(chain.above[0]?.via).toBe(BRETON[1]?.id)
    })

    // CMS-779: a step of a city's chain is proved by the element it came by, so each path carries them
    it('gives each path the element each of its territories was reached by, the first by none', () => {
      const paths = territoryPaths(territoryChain(authorityElementIndex(BRETON), BRITTANY, 1400))
      expect(paths.map(({ territories, via }) => [territories, via])).toEqual([
        [
          [BRITTANY, FRANCE],
          [null, BRETON[1]?.id],
        ],
      ])
    })

    it('gives each branch of a divided chain its own elements', () => {
      const toFrance = element(BRITTANY, 1300, { under: FRANCE })
      const toEngland = element(BRITTANY, 1300, { under: ENGLAND })
      const index = authorityElementIndex([
        toFrance,
        toEngland,
        element(FRANCE, 987),
        element(ENGLAND, 1066),
      ])
      const paths = territoryPaths(territoryChain(index, BRITTANY, 1400))
      expect(paths.map(({ via }) => via)).toEqual([
        [null, toFrance.id],
        [null, toEngland.id],
      ])
    })
  })

  describe('variants', () => {
    it('ends an element without an end where the next one of its nature starts, never running on', () => {
      const index = authorityElementIndex([
        element(BRITTANY, 1100, { under: ENGLAND }),
        element(BRITTANY, 1213, { under: FRANCE }),
        element(FRANCE, 987),
        element(ENGLAND, 1066),
      ])
      expect(readPaths(territoryChain(index, BRITTANY, 1212))).toEqual(['2>4 sovereign'])
      expect(readPaths(territoryChain(index, BRITTANY, 1213))).toEqual(['2>3 sovereign'])
    })

    it('ignores an end entered past the next start: the element does not run on into the next', () => {
      const index = authorityElementIndex([
        element(BRITTANY, 1100, { under: ENGLAND, end: 1300 }),
        element(BRITTANY, 1213, { under: FRANCE }),
        element(FRANCE, 987),
        element(ENGLAND, 1066),
      ])
      expect(readPaths(territoryChain(index, BRITTANY, 1250))).toEqual(['2>3 sovereign'])
    })

    it('leaves an interregnum unknown: an end entered before the next start, nothing in force between', () => {
      const index = authorityElementIndex([
        element(ENGLAND, 1066, { end: 1648 }),
        element(ENGLAND, 1660),
      ])
      expect(readPaths(territoryChain(index, ENGLAND, 1648))).toEqual(['4 sovereign'])
      expect(readPaths(territoryChain(index, ENGLAND, 1655))).toEqual(['4 unknown'])
      expect(readPaths(territoryChain(index, ENGLAND, 1660))).toEqual(['4 sovereign'])
    })

    it('keeps two effective readings of the same start as two paths', () => {
      const index = authorityElementIndex([
        element(BRITTANY, 1213, { under: FRANCE }),
        element(BRITTANY, 1213, { under: ENGLAND }),
        element(FRANCE, 987),
        element(ENGLAND, 1066),
      ])
      expect(readPaths(territoryChain(index, BRITTANY, 1300))).toEqual([
        '2>3 sovereign',
        '2>4 sovereign',
      ])
    })

    it('follows the effective subjection over a homage in force the same year', () => {
      const index = authorityElementIndex([
        element(BRITTANY, 1213, { under: FRANCE }),
        element(BRITTANY, 1213, { under: ENGLAND, nature: 'homage' }),
        element(FRANCE, 987),
        element(ENGLAND, 1066),
      ])
      expect(readPaths(territoryChain(index, BRITTANY, 1300))).toEqual(['2>3 sovereign'])
    })

    it('follows a homage alone when no effective element is in force', () => {
      const index = authorityElementIndex([
        element(BRITTANY, 1213, { under: FRANCE, nature: 'homage' }),
        element(FRANCE, 987),
      ])
      expect(readPaths(territoryChain(index, BRITTANY, 1300))).toEqual(['2>3 sovereign'])
    })

    it('lets a reading replace « unknown »: a suzerain or a sovereign read beside it is followed', () => {
      const index = authorityElementIndex([
        element(BRITTANY, 1213, { unknown: true }),
        element(BRITTANY, 1213, { under: FRANCE }),
        element(FRANCE, 1213, { unknown: true }),
        element(FRANCE, 1213),
      ])
      expect(readPaths(territoryChain(index, BRITTANY, 1300))).toEqual(['2>3 sovereign'])
    })

    it('follows a homage in force across a gap of the effective elements', () => {
      const index = authorityElementIndex([
        element(BRITTANY, 1100, { under: ENGLAND, end: 1200 }),
        element(BRITTANY, 1150, { under: FRANCE, nature: 'homage' }),
        element(FRANCE, 987),
        element(ENGLAND, 1066),
      ])
      expect(readPaths(territoryChain(index, BRITTANY, 1250))).toEqual(['2>3 sovereign'])
    })

    it('ends « unknown » on an element that says no reading places the territory', () => {
      const index = authorityElementIndex([element(BRITTANY, 1213, { unknown: true })])
      expect(readPaths(territoryChain(index, BRITTANY, 1300))).toEqual(['2 unknown'])
    })

    it('keeps a sovereign reading beside a suzerain read the same start', () => {
      const index = authorityElementIndex([
        element(BRITTANY, 1213),
        element(BRITTANY, 1213, { under: FRANCE }),
        element(FRANCE, 987),
      ])
      expect(readPaths(territoryChain(index, BRITTANY, 1300))).toEqual([
        '2 sovereign',
        '2>3 sovereign',
      ])
    })

    it('joins two chains at the same territory at different depths — the junction', () => {
      const index = authorityElementIndex([
        ...BRETON,
        element(LORDSHIP, 1300, { under: NANTES_COUNTY }),
        element(NANTES_COUNTY, 1200, { under: BRITTANY }),
        element(BURGUNDY, 1032, { under: FRANCE }),
      ])
      expect(readPaths(territoryChain(index, LORDSHIP, 1400))).toEqual(['6>1>2>3 sovereign'])
      expect(readPaths(territoryChain(index, BURGUNDY, 1400))).toEqual(['5>3 sovereign'])
    })
  })

  describe('managed errors', () => {
    it('ends a loop as « loop » rather than climbing forever', () => {
      const index = authorityElementIndex([
        element(BRITTANY, 1213, { under: FRANCE }),
        element(FRANCE, 1213, { under: BRITTANY }),
      ])
      expect(readPaths(territoryChain(index, BRITTANY, 1300))).toEqual(['2>3>2 loop'])
    })

    it('ends a territory under itself as « loop »', () => {
      const index = authorityElementIndex([element(BRITTANY, 1213, { under: BRITTANY })])
      expect(readPaths(territoryChain(index, BRITTANY, 1300))).toEqual(['2>2 loop'])
    })
  })

  describe('unmanaged errors', () => {
    it('throws on a branch that ends with no reason, which no chain it built has', () => {
      const broken: TerritoryChainNode = { territory: BRITTANY, via: null, above: [], end: null }
      expect(() => territoryPaths(broken)).toThrow(/no reason/)
    })
  })

  describe('edge cases', () => {
    it('ends « unknown » for a territory with no element at all', () => {
      expect(readPaths(territoryChain(authorityElementIndex([]), BRITTANY, 1300))).toEqual([
        '2 unknown',
      ])
    })

    it('ends « unknown » before the first element starts', () => {
      expect(readPaths(territoryChain(authorityElementIndex(BRETON), BRITTANY, 800))).toEqual([
        '2 unknown',
      ])
    })

    it('covers its end year, and not the year after', () => {
      const index = authorityElementIndex([element(ENGLAND, 1066, { end: 1648 })])
      expect(elementsInForce(index, ENGLAND, 1648)).toHaveLength(1)
      expect(elementsInForce(index, ENGLAND, 1649)).toHaveLength(0)
    })

    it('lists a reading entered twice once', () => {
      const index = authorityElementIndex([
        element(BRITTANY, 1213, { under: FRANCE }),
        element(BRITTANY, 1213, { under: FRANCE }),
        element(FRANCE, 987),
      ])
      expect(readPaths(territoryChain(index, BRITTANY, 1300))).toEqual(['2>3 sovereign'])
    })

    it('keeps the other territories out of a territory’s elements in force', () => {
      expect(
        elementsInForce(authorityElementIndex(BRETON), FRANCE, 1400).map((p) => p.territory)
      ).toEqual([FRANCE])
    })
  })
})

/**
 * An element by its years.
 * @param start - its start
 * @param end - its end entered
 * @param nature - its nature
 * @returns the element
 */
function years(start: number, end: number | null = null, nature: LinkNature = 'effective') {
  return { nature, start, end }
}

// CMS-832: a territory keeps its own colour, and wears another over a period
describe('colourInForce', () => {
  it('gives the colour of the element in force, « no colour » included', () => {
    expect(colourInForce([{ colour: '#7a1f3d' }], '#0768f0')).toBe('#7a1f3d')
    expect(colourInForce([{ colour: 'none' }], '#0768f0')).toBe('none')
  })

  it('gives its own where no element gives one, or none is in force', () => {
    expect(colourInForce([{}], '#0768f0')).toBe('#0768f0')
    expect(colourInForce([], null)).toBeNull()
  })

  it('gives the first colour given where the readings divide', () => {
    expect(colourInForce([{}, { colour: '#7a1f3d' }], '#0768f0')).toBe('#7a1f3d')
  })
})

describe('lastYearInForce', () => {
  it('ends the year before the next element of its nature, its end entered never past it', () => {
    const all = [years(939), years(1213), years(1300, null, 'homage')]
    expect(lastYearInForce(years(939), all)).toBe(1212)
    expect(lastYearInForce(years(939, 1500), all)).toBe(1212)
    expect(lastYearInForce(years(939, 1100), all)).toBe(1100)
  })

  it('is open with no end and nothing of its nature after it, whatever comes of the other nature', () => {
    const all = [years(939), years(1213), years(1300, null, 'homage')]
    expect(lastYearInForce(years(1213), all)).toBeNull()
    expect(lastYearInForce(years(1213, 1488), all)).toBe(1488)
    expect(lastYearInForce(years(1300, null, 'homage'), all)).toBeNull()
  })

  it('reads two elements of one start as two readings, neither bounding the other', () => {
    const all = [years(939), years(939), years(1213)]
    expect(lastYearInForce(years(939), all)).toBe(1212)
  })
})

const at = (elements: AuthorityElement[], year: number) =>
  readPaths(territoryChain(authorityElementIndex(elements), BRITTANY, year))

describe('an element proposed by a map (CARTO-793)', () => {
  it('is followed where no element read is in force', () => {
    const proposal = element(BRITTANY, 1300, { under: FRANCE, proposed: true })
    expect(at([proposal, element(FRANCE, 987)], 1400)).toEqual(['2>3 sovereign'])
    expect(at([element(BRITTANY, 900, { end: 1200 }), proposal], 1400)).toEqual(['2>3 unknown'])
  })

  it('never replaces an element read, even one that starts before it', () => {
    const proposal = element(BRITTANY, 1300, { under: ENGLAND, proposed: true })
    expect(at([...BRETON, proposal], 1400)).toEqual(['2>3 sovereign'])
  })

  it('yields to a homage read, though the proposal is effective', () => {
    const homage = element(BRITTANY, 1200, { under: FRANCE, nature: 'homage' })
    const proposal = element(BRITTANY, 1300, { under: ENGLAND, proposed: true })
    expect(at([homage, proposal], 1400)).toEqual(['2>3 unknown'])
  })

  it('does not cut an element read short, and is itself cut by one', () => {
    const read = { nature: 'effective', start: 1213, end: null } as const
    const proposal = { nature: 'effective', start: 1300, end: null, proposed: true } as const
    const later = { nature: 'effective', start: 1350, end: null } as const
    expect(lastYearInForce(read, [read, proposal])).toBeNull()
    expect(lastYearInForce(proposal, [read, proposal, later])).toBe(1349)
  })
})
