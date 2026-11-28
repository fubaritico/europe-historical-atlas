import { describe, expect, it } from 'vitest'

import { tickedHolders } from './tickedHolders'

// CARTO-370, `s20`: a holder ticked that no box of the map open stands for filters nothing.
describe('tickedHolders', () => {
  describe('happy path', () => {
    it('keeps the Empire ticked when a box stands for it', () => {
      expect([...tickedHolders(new Set(['wd:Q12548']), new Set(['wd:Q12548', 'none']))]).toEqual([
        'wd:Q12548',
      ])
    })
  })

  describe('variants', () => {
    it('drops Venice, ticked on another map, when no box of this one stands for it', () => {
      expect([
        ...tickedHolders(new Set(['wd:Q12548', 'wd:Q4948']), new Set(['wd:Q12548', 'none'])),
      ]).toEqual(['wd:Q12548'])
    })
  })

  // CARTO-591: a key is read as the box of the map open that is the same territory, by the verdict's rule.
  describe('the same territory under another key', () => {
    it('reads a box ticked by the Wikidata id alone, before, as the box that now carries both ids', () => {
      expect([
        ...tickedHolders(new Set(['wd:Q2110']), new Set(['wd:Q2110|terr:412', 'none'])),
      ]).toEqual(['wd:Q2110|terr:412'])
    })

    it('reads a box ticked on a map that knew both ids as this map’s box by the number alone', () => {
      expect([...tickedHolders(new Set(['wd:Q2110|terr:412']), new Set(['terr:412']))]).toEqual([
        'terr:412',
      ])
    })

    it('never reads a box as another territory’s: two different Wikidata ids, the same number', () => {
      expect(tickedHolders(new Set(['wd:Q1|terr:412']), new Set(['wd:Q2|terr:412'])).size).toBe(0)
    })
  })

  // L3–L4: N/A — pure.

  describe('edge cases', () => {
    it('gives nothing when nothing is ticked', () => {
      expect(tickedHolders(new Set(), new Set(['none'])).size).toBe(0)
    })
  })
})
