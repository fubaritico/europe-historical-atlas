import { describe, expect, it } from 'vitest'

import { authorityElementIndex } from '@europe-historical-atlas/core/data/territoryChain'

import { loopThrough, territoriesCoveredAt } from './authorityElementsOfBase'

import type { AuthorityElement } from '@europe-historical-atlas/core/data/territoryChain'

let nextId = 1

/**
 * An element of a territory from a year.
 * @param territory - the territory
 * @param start - its start year
 * @param under - its suzerain; absent → sovereign
 * @param end - its end year, when entered
 * @returns the element
 */
function element(territory: number, start: number, under?: number, end?: number): AuthorityElement {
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

describe('authorityElementsOfBase', () => {
  describe('happy path', () => {
    it('offers at a year the territories an element covers then', () => {
      const index = authorityElementIndex([element(BRITTANY, 1213, FRANCE), element(FRANCE, 987)])
      expect(territoriesCoveredAt(index, 1400).sort()).toEqual([BRITTANY, FRANCE])
    })

    it('finds no loop when the suzerain climbs elsewhere', () => {
      expect(loopThrough([element(FRANCE, 987)], element(BRITTANY, 1213, FRANCE))).toBeNull()
    })
  })

  describe('variants', () => {
    it('names a loop through the suzerain’s own chain, the territory first and last', () => {
      const elements = [element(NANTES, 1200, BRITTANY), element(BRITTANY, 1213, FRANCE)]
      expect(loopThrough(elements, element(FRANCE, 1300, NANTES))).toEqual({
        year: 1300,
        territories: [FRANCE, NANTES, BRITTANY, FRANCE],
      })
    })

    it('finds a loop a later element closes, whichever was entered first', () => {
      const later = [element(FRANCE, 987), element(FRANCE, 1400, BRITTANY)]
      expect(loopThrough(later, element(BRITTANY, 1300, FRANCE))).toEqual({
        year: 1400,
        territories: [BRITTANY, FRANCE, BRITTANY],
      })
    })

    it('finds no loop when the suzerain’s chain went through the territory only another year', () => {
      const elements = [element(FRANCE, 1100, BRITTANY, 1150), element(FRANCE, 1151)]
      expect(loopThrough(elements, element(BRITTANY, 1300, FRANCE))).toBeNull()
    })

    it('finds no loop past the element’s own end, nor past the next element of its territory', () => {
      const later = [element(FRANCE, 987), element(FRANCE, 1400, BRITTANY)]
      expect(loopThrough(later, element(BRITTANY, 1300, FRANCE, 1350))).toBeNull()
      expect(
        loopThrough([...later, element(BRITTANY, 1380)], element(BRITTANY, 1300, FRANCE))
      ).toBeNull()
    })
  })

  describe('managed errors', () => {
    it('names a territory under itself as a loop', () => {
      expect(loopThrough([], element(BRITTANY, 1300, BRITTANY))).toEqual({
        year: 1300,
        territories: [BRITTANY, BRITTANY],
      })
    })
  })

  // L4: N/A — pure functions over elements already read (`authorityElementOf` leaves out what cannot be)

  describe('edge cases', () => {
    it('offers no territory in a gap or before its first element', () => {
      const index = authorityElementIndex([
        element(ENGLAND, 1066, undefined, 1648),
        element(ENGLAND, 1660),
      ])
      expect(territoriesCoveredAt(index, 1655)).toEqual([])
      expect(territoriesCoveredAt(index, 1000)).toEqual([])
    })

    it('offers nothing over a base with no element', () => {
      expect(territoriesCoveredAt(authorityElementIndex([]), 1400)).toEqual([])
    })
  })
})
