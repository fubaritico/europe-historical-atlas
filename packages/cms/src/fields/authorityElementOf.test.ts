import { describe, expect, it } from 'vitest'

import { authorityElementOf } from './authorityElementOf'

import type { StoredElement } from './authorityElementOf'

/** The duché de Bretagne under the royaume de France from 1213, as the base stores it. */
const BRETON: StoredElement = {
  id: 7,
  territory: 2,
  answersTo: 'suzerain',
  suzerain: 3,
  nature: 'effective',
  date: { start: { year: 1213 } },
  persons: [{ person: 40 }, { person: 41 }],
}

describe('authorityElementOf', () => {
  describe('happy path', () => {
    it('reads an element under a suzerain, its persons as a bonus and no end', () => {
      expect(authorityElementOf(BRETON)).toEqual({
        id: 7,
        territory: 2,
        answersTo: 'suzerain',
        suzerain: 3,
        nature: 'effective',
        start: { year: 1213, month: null, day: null, calendar: null, circa: false, margin: null },
        end: null,
        persons: [
          { person: 40, from: null },
          { person: 41, from: null },
        ],
      })
    })
  })

  describe('variants', () => {
    it('reads a sovereign element without a suzerain', () => {
      const read = authorityElementOf({ ...BRETON, answersTo: 'sovereign', suzerain: null })
      expect(read?.answersTo).toBe('sovereign')
      expect(read).not.toHaveProperty('suzerain')
    })

    it('reads an unknown element', () => {
      expect(authorityElementOf({ ...BRETON, answersTo: 'unknown' })?.answersTo).toBe('unknown')
    })

    it('reads the end a source gives', () => {
      const read = authorityElementOf({
        ...BRETON,
        date: { start: { year: 1213 }, end: { year: 1488 } },
      })
      expect(read?.end?.year).toBe(1488)
    })

    // CARTO-794: the chain follows a proposal only where nothing read is in force, so it must be told
    it('says an element a map proposed, and leaves one read unmarked', () => {
      expect(authorityElementOf({ ...BRETON, proposed: true })?.proposed).toBe(true)
      expect(authorityElementOf({ ...BRETON, proposed: false })).not.toHaveProperty('proposed')
    })

    it('reads the colour worn over it, and none for one left empty (CMS-832)', () => {
      expect(authorityElementOf({ ...BRETON, colour: '#7a1f3d' })?.colour).toBe('#7a1f3d')
      expect(authorityElementOf({ ...BRETON, colour: '' })).not.toHaveProperty('colour')
    })

    it('reads populated relations as their ids', () => {
      const read = authorityElementOf({ ...BRETON, territory: { id: 2 }, suzerain: { id: 3 } })
      expect(read).toMatchObject({ territory: 2, suzerain: 3 })
    })
  })

  describe('managed errors', () => {
    it('leaves out an element under a suzerain whose record is gone', () => {
      expect(authorityElementOf({ ...BRETON, suzerain: null })).toBeNull()
    })

    it('leaves out an element whose territory is gone', () => {
      expect(authorityElementOf({ ...BRETON, territory: null })).toBeNull()
    })

    it('leaves out an element with no start year', () => {
      expect(authorityElementOf({ ...BRETON, date: { start: { year: null } } })).toBeNull()
    })

    it('leaves out an element whose end is unreadable', () => {
      expect(
        authorityElementOf({ ...BRETON, date: { start: { year: 1213 }, end: { year: 0 } } })
      ).toBeNull()
    })
  })

  describe('unmanaged errors', () => {
    it('leaves out an element whose nature or answer is neither of the lists', () => {
      expect(authorityElementOf({ ...BRETON, nature: 'alliance' })).toBeNull()
      expect(authorityElementOf({ ...BRETON, answersTo: 'no-one' })).toBeNull()
    })
  })

  describe('edge cases', () => {
    it('keeps the element when a person is gone, leaving out that person', () => {
      expect(
        authorityElementOf({ ...BRETON, persons: [{ person: null }, { person: 41 }] })?.persons
      ).toEqual([{ person: 41, from: null }])
    })

    it('reads an element with no list of persons', () => {
      expect(authorityElementOf({ ...BRETON, persons: null })?.persons).toEqual([])
    })
  })
})
