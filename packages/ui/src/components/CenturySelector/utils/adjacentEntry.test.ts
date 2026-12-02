import { describe, expect, it } from 'vitest'

import { adjacentEntry } from './adjacentEntry'

import type { CenturyEntry } from '../centuryEntry'

const ENTRIES: CenturyEntry[] = [
  { century: 10, year: 1000 },
  { century: 11, year: 1100 },
  { century: 12, year: null },
  { century: 13, year: 1300 },
]

describe('adjacentEntry', () => {
  describe('happy path', () => {
    it('goes to the century before, which has a map', () => {
      expect(adjacentEntry(ENTRIES, 11, -1)).toEqual({ century: 10, year: 1000 })
    })
  })

  describe('variants', () => {
    it('skips a century « à venir » on its way to the next one that has a map', () => {
      expect(adjacentEntry(ENTRIES, 11, 1)).toEqual({ century: 13, year: 1300 })
    })
  })

  // L3: N/A — nothing refused: an answer, or none.
  // L4: N/A — no input it cannot read.

  describe('edge cases', () => {
    it('finds nothing past either end', () => {
      expect(adjacentEntry(ENTRIES, 10, -1)).toBeNull()
      expect(adjacentEntry(ENTRIES, 13, 1)).toBeNull()
    })

    it('finds nothing from a century outside the list', () => {
      expect(adjacentEntry(ENTRIES, 20, -1)).toBeNull()
    })
  })
})
