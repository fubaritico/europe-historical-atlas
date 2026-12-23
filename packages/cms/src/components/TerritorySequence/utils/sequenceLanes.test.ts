import { describe, expect, it } from 'vitest'

import { axisYears, sequenceLanes } from './sequenceLanes'

import type { SequenceElement } from './sequenceLanes'

/**
 * An element of the sequence.
 * @param id - its record
 * @param start - its start year
 * @param options - its end, its suzerain, its nature
 * @param options.end - the end entered
 * @param options.under - the suzerain's name; absent → sovereign
 * @param options.nature - the nature; effective by default
 * @returns the element
 */
function element(
  id: number,
  start: number,
  options: { end?: number; under?: string; nature?: 'effective' | 'homage' } = {}
): SequenceElement {
  return {
    id,
    answersTo: options.under === undefined ? 'sovereign' : 'suzerain',
    suzerainName: options.under ?? null,
    nature: options.nature ?? 'effective',
    start,
    end: options.end ?? null,
  }
}

describe('sequenceLanes', () => {
  describe('happy path', () => {
    it('lays the duchy of Brittany sovereign, then under France, on one lane, the first ending where the second starts', () => {
      const frieze = sequenceLanes([
        element(2, 1213, { under: 'royaume de France' }),
        element(1, 900),
      ])
      expect(frieze.lanes).toHaveLength(1)
      expect(frieze.lanes[0]?.map((band) => [band.from, band.to, band.open])).toEqual([
        [900, 1212, false],
        // A quarter of the 313 years named, past the last
        [1213, 1213 + 79, true],
      ])
    })
  })

  describe('the years written on the axis', () => {
    it('writes a lone year and none after it: the open end is no year', () => {
      expect(
        axisYears(sequenceLanes([element(1, 1400, { under: 'seigneurie des O’Neill' })]))
      ).toEqual([1400])
    })

    it('writes each start and each end entered', () => {
      const frieze = sequenceLanes([element(1, 1066, { end: 1400 }), element(2, 1660)])
      expect(axisYears(frieze)).toEqual([1066, 1400, 1660])
    })

    it('leaves out a year too close to the one before to be read', () => {
      const frieze = sequenceLanes([
        element(1, 900),
        element(2, 1213, { under: 'royaume de France' }),
        element(3, 1215, { under: 'royaume d’Angleterre' }),
      ])
      expect(axisYears(frieze)).toEqual([900, 1213])
    })

    it('writes one year at most against the right edge, the last', () => {
      const frieze = sequenceLanes([
        element(1, 1000, { end: 1050 }),
        element(2, 1187, { end: 1200 }),
      ])
      expect(axisYears(frieze)).toEqual([1000, 1050, 1200])
    })

    it('ends at the last end entered when no band is open', () => {
      const frieze = sequenceLanes([element(1, 1100, { end: 1300 })])
      expect(frieze.to).toBe(1300)
      expect(axisYears(frieze)).toEqual([1100, 1300])
    })
  })

  describe('variants', () => {
    it('never cuts short a reading by a proposal of a map', () => {
      const frieze = sequenceLanes([
        element(1, 1130),
        { ...element(2, 1500, { under: 'couronne d’Aragon' }), proposed: true },
      ])
      expect(frieze.lanes[0]?.[0]).toMatchObject({ from: 1130, open: true })
      expect(frieze.lanes).toHaveLength(2)
    })

    it('puts two readings of one start on two lanes', () => {
      const frieze = sequenceLanes([
        element(1, 1213, { under: 'royaume de France' }),
        element(2, 1213, { under: 'royaume d’Angleterre' }),
      ])
      expect(frieze.lanes).toHaveLength(2)
    })

    it('leaves an interregnum empty between two bands of one lane', () => {
      const frieze = sequenceLanes([element(1, 1066, { end: 1648 }), element(2, 1660)])
      expect(frieze.lanes[0]?.map((band) => [band.from, band.to])).toEqual([
        [1066, 1648],
        // A quarter of the 594 years named, past the last
        [1660, 1660 + 149],
      ])
    })

    it('puts a homage on its own lane beside the effective elements it overlaps', () => {
      const frieze = sequenceLanes([
        element(1, 1100, { under: 'royaume de France' }),
        element(2, 1150, { under: 'Empire', nature: 'homage' }),
      ])
      expect(frieze.lanes).toHaveLength(2)
    })
  })

  // L3: N/A — nothing is refused: the elements come as the base holds them
  // L4: N/A — pure arithmetic over numbers already read

  describe('edge cases', () => {
    it('draws no lane for a territory with no element', () => {
      expect(sequenceLanes([])).toEqual({ from: 0, to: 0, lanes: [] })
    })

    it('stops an end entered past the next start at that start', () => {
      const frieze = sequenceLanes([
        element(1, 1100, { under: 'royaume d’Angleterre', end: 1300 }),
        element(2, 1213, { under: 'royaume de France' }),
      ])
      expect(frieze.lanes[0]?.[0]?.to).toBe(1212)
    })
  })
})
