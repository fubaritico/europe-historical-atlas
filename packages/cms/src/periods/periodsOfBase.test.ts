import { describe, expect, it } from 'vitest'

import { periodIndex } from '@europe-historical-atlas/core/data/territoryChain'

import { loopThrough, territoriesCoveredAt } from './periodsOfBase'

import type { DependencyPeriod } from '@europe-historical-atlas/core/data/territoryChain'

let nextId = 1

/**
 * A period of a territory from a year.
 * @param territory - the territory
 * @param start - its start year
 * @param under - its suzerain; absent → sovereign
 * @param end - its end year, when entered
 * @returns the period
 */
function period(territory: number, start: number, under?: number, end?: number): DependencyPeriod {
  const base = {
    id: nextId++,
    territory,
    nature: 'effective' as const,
    start: { year: start, month: null, day: null, calendar: null, circa: false, margin: null },
    end:
      end === undefined
        ? null
        : { year: end, month: null, day: null, calendar: null, circa: false, margin: null },
    persons: [],
  }
  return under === undefined
    ? { ...base, answersTo: 'sovereign' }
    : { ...base, answersTo: 'suzerain', suzerain: under }
}

const NANTES = 1
const BRITTANY = 2
const FRANCE = 3
const ENGLAND = 4

describe('periodsOfBase', () => {
  describe('happy path', () => {
    it('offers at a year the territories a period covers then', () => {
      const index = periodIndex([period(BRITTANY, 1213, FRANCE), period(FRANCE, 987)])
      expect(territoriesCoveredAt(index, 1400).sort()).toEqual([BRITTANY, FRANCE])
    })

    it('finds no loop when the suzerain climbs elsewhere', () => {
      expect(loopThrough([period(FRANCE, 987)], period(BRITTANY, 1213, FRANCE))).toBeNull()
    })
  })

  describe('variants', () => {
    it('names a loop through the suzerain’s own chain, the territory first and last', () => {
      const periods = [period(NANTES, 1200, BRITTANY), period(BRITTANY, 1213, FRANCE)]
      expect(loopThrough(periods, period(FRANCE, 1300, NANTES))).toEqual({
        year: 1300,
        territories: [FRANCE, NANTES, BRITTANY, FRANCE],
      })
    })

    it('finds a loop a later period closes, whichever was entered first', () => {
      const later = [period(FRANCE, 987), period(FRANCE, 1400, BRITTANY)]
      expect(loopThrough(later, period(BRITTANY, 1300, FRANCE))).toEqual({
        year: 1400,
        territories: [BRITTANY, FRANCE, BRITTANY],
      })
    })

    it('finds no loop when the suzerain’s chain went through the territory only another year', () => {
      const periods = [period(FRANCE, 1100, BRITTANY, 1150), period(FRANCE, 1151)]
      expect(loopThrough(periods, period(BRITTANY, 1300, FRANCE))).toBeNull()
    })

    it('finds no loop past the period’s own end, nor past the next period of its territory', () => {
      const later = [period(FRANCE, 987), period(FRANCE, 1400, BRITTANY)]
      expect(loopThrough(later, period(BRITTANY, 1300, FRANCE, 1350))).toBeNull()
      expect(
        loopThrough([...later, period(BRITTANY, 1380)], period(BRITTANY, 1300, FRANCE))
      ).toBeNull()
    })
  })

  describe('managed errors', () => {
    it('names a territory under itself as a loop', () => {
      expect(loopThrough([], period(BRITTANY, 1300, BRITTANY))).toEqual({
        year: 1300,
        territories: [BRITTANY, BRITTANY],
      })
    })
  })

  // L4: N/A — pure functions over periods already read (`dependencyPeriodOf` leaves out what cannot be)

  describe('edge cases', () => {
    it('offers no territory in a gap or before its first period', () => {
      const index = periodIndex([period(ENGLAND, 1066, undefined, 1648), period(ENGLAND, 1660)])
      expect(territoriesCoveredAt(index, 1655)).toEqual([])
      expect(territoriesCoveredAt(index, 1000)).toEqual([])
    })

    it('offers nothing over a base with no period', () => {
      expect(territoriesCoveredAt(periodIndex([]), 1400)).toEqual([])
    })
  })
})
