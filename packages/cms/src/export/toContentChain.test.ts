import { describe, expect, it } from 'vitest'

import { chainRegister, contentChain, sheetPerson, territoryHolder } from './toContentChain'

import type { DocPerson, DocTerritory } from './toContentChain'
import type { StoredElement } from '../fields/authorityElementOf'

/**
 * A date group from a year, its end when given.
 * @param from - the first year
 * @param to - the last, when entered
 * @returns the group
 */
function span(from: number, to?: number) {
  return { start: { year: from }, ...(to === undefined ? {} : { end: { year: to } }) }
}

/** Nantes in 1100: the county, the duchy, the kingdom. */
const TERRITORIES: DocTerritory[] = [
  { id: 1, name: 'comté de Nantes', wikidata: 'Q1', kind: 'county' },
  { id: 2, name: 'duché de Bretagne', wikidata: 'Q2', kind: 'duchy' },
  { id: 3, name: 'royaume de France', wikidata: null, kind: 'kingdom' },
]

/** The county under the duchy, the duchy under the kingdom, the kingdom sovereign. */
const ELEMENTS: StoredElement[] = [
  {
    id: 11,
    territory: 1,
    answersTo: 'suzerain',
    suzerain: 2,
    nature: 'effective',
    date: span(1084),
  },
  {
    id: 12,
    territory: 2,
    answersTo: 'suzerain',
    suzerain: 3,
    nature: 'effective',
    date: span(1000),
  },
  { id: 13, territory: 3, answersTo: 'sovereign', nature: 'effective', date: span(987) },
]

/** Alain IV, the duke. */
const PERSONS: DocPerson[] = [{ id: 7, name: 'Alain IV', wikidata: 'Q7' }]

describe('contentChain', () => {
  describe('happy path', () => {
    it('writes the chain of Nantes in 1100, each territory with its Wikidata id, its number, its kind and its element', () => {
      const register = chainRegister(TERRITORIES, ELEMENTS, PERSONS)

      expect(contentChain(register, 1, 1100, 'city sheet 5')).toEqual([
        {
          territories: [
            { territory: 1, name: 'comté de Nantes', wikidata: 'Q1', kind: 'county', via: null },
            { territory: 2, name: 'duché de Bretagne', wikidata: 'Q2', kind: 'duchy', via: '11' },
            { territory: 3, name: 'royaume de France', wikidata: null, kind: 'kingdom', via: '12' },
          ],
          end: 'sovereign',
        },
      ])
    })
  })

  describe('variants', () => {
    it('reads a resolved territory as a bare one', () => {
      const register = chainRegister(TERRITORIES, ELEMENTS, PERSONS)

      expect(contentChain(register, { id: 1 }, 1100, 'city sheet 5')).toEqual(
        contentChain(register, 1, 1100, 'city sheet 5')
      )
    })

    it('ends « unknown » in a gap: an end entered before the next start leaves nothing in force', () => {
      const register = chainRegister(
        TERRITORIES,
        [
          {
            id: 11,
            territory: 1,
            answersTo: 'suzerain',
            suzerain: 2,
            nature: 'effective',
            date: span(1050, 1090),
          },
          {
            id: 14,
            territory: 1,
            answersTo: 'suzerain',
            suzerain: 2,
            nature: 'effective',
            date: span(1120),
          },
        ],
        PERSONS
      )

      expect(contentChain(register, 1, 1100, 'city sheet 5')).toEqual([
        {
          territories: [
            { territory: 1, name: 'comté de Nantes', wikidata: 'Q1', kind: 'county', via: null },
          ],
          end: 'unknown',
        },
      ])
    })

    it('keeps two readings of the same start as two readings', () => {
      const register = chainRegister(
        TERRITORIES,
        [
          {
            id: 11,
            territory: 1,
            answersTo: 'suzerain',
            suzerain: 2,
            nature: 'effective',
            date: span(1084),
          },
          {
            id: 15,
            territory: 1,
            answersTo: 'suzerain',
            suzerain: 3,
            nature: 'effective',
            date: span(1084),
          },
          ...ELEMENTS.slice(1),
        ],
        PERSONS
      )

      expect(
        contentChain(register, 1, 1100, 'city sheet 5')?.map(({ territories }) =>
          territories.map(({ territory }) => territory)
        )
      ).toEqual([
        [1, 2, 3],
        [1, 3],
      ])
    })

    it('writes a territory with no kind without one', () => {
      const register = chainRegister([{ id: 1, name: 'comté de Nantes' }], [], [])

      expect(contentChain(register, 1, 1100, 'city sheet 5')?.[0]?.territories[0]).toEqual({
        territory: 1,
        name: 'comté de Nantes',
        wikidata: null,
        via: null,
      })
    })
  })

  describe('edge cases', () => {
    it('writes no chain for a sheet that names no territory', () => {
      expect(
        contentChain(chainRegister(TERRITORIES, ELEMENTS, PERSONS), null, 1100, 'city sheet 5')
      ).toBeNull()
    })

    it('leaves out of the chains an element core cannot read: the chain ends « unknown » above its territory', () => {
      const register = chainRegister(
        TERRITORIES,
        [
          {
            id: 11,
            territory: 1,
            answersTo: 'suzerain',
            suzerain: 2,
            nature: 'effective',
            date: null,
          },
        ],
        PERSONS
      )

      expect(contentChain(register, 1, 1100, 'city sheet 5')?.[0]?.end).toBe('unknown')
    })
  })

  describe('managed errors', () => {
    it('stops the export at a territory with no name, naming it', () => {
      expect(() => chainRegister([{ id: 4, name: '' }], [], [])).toThrow(
        '[CMS] territory 4: no name'
      )
    })

    it('stops the export at a person with no name, naming it', () => {
      expect(() => chainRegister([], [], [{ id: 8, name: null }])).toThrow(
        '[CMS] person 8: no name'
      )
    })

    it('stops the export when the chain names a territory the register lacks', () => {
      const register = chainRegister(TERRITORIES.slice(0, 2), ELEMENTS, PERSONS)

      expect(() => contentChain(register, 1, 1100, 'city sheet 5')).toThrow(
        'city sheet 5: it names territory 3, which the export did not read'
      )
    })
  })
})

describe('territoryHolder', () => {
  const register = chainRegister(TERRITORIES, ELEMENTS, PERSONS)

  describe('happy path', () => {
    it('gives the territory the sheet is under, by its name, its Wikidata id and its number', () => {
      expect(territoryHolder(register, 2, 'city sheet 5')).toEqual({
        name: 'duché de Bretagne',
        wikidata: 'Q2',
        territory: 2,
      })
    })
  })

  describe('variants', () => {
    it('reads a resolved territory as a bare one, and one with no Wikidata id by its number alone', () => {
      expect(territoryHolder(register, { id: 3 }, 'city sheet 5')).toEqual({
        name: 'royaume de France',
        wikidata: null,
        territory: 3,
      })
    })
  })

  describe('edge cases', () => {
    it('gives no holder for a sheet that names no territory', () => {
      expect(territoryHolder(register, null, 'city sheet 5')).toBeNull()
    })
  })

  describe('managed errors', () => {
    it('stops the export at a sheet whose territory the export did not read, naming both', () => {
      expect(() => territoryHolder(register, 9, 'city sheet 5')).toThrow(
        'city sheet 5: it names territory 9, which the export did not read'
      )
    })
  })
})

describe('sheetPerson', () => {
  const register = chainRegister(TERRITORIES, ELEMENTS, PERSONS)

  describe('happy path', () => {
    it('gives the person the sheet names, by its name and its Wikidata id', () => {
      expect(sheetPerson(register, { id: 7 }, 'city sheet 5')).toEqual({
        name: 'Alain IV',
        wikidata: 'Q7',
      })
    })
  })

  describe('edge cases', () => {
    it('gives no person for a sheet that names none', () => {
      expect(sheetPerson(register, null, 'city sheet 5')).toBeNull()
    })
  })

  describe('managed errors', () => {
    it('stops the export at a sheet whose person the export did not read', () => {
      expect(() => sheetPerson(register, 9, 'city sheet 5')).toThrow(
        'city sheet 5: it names person 9, which the export did not read'
      )
    })
  })
})
