import { describe, expect, it } from 'vitest'

import { sequenceLanes } from './sequenceLanes'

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
        [1213, 1213 + 25, true],
      ])
    })
  })

  describe('variants', () => {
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
        [1660, 1660 + 25],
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
