import { describe, expect, it } from 'vitest'

import { chainRegister } from './toContentChain'
import { toContentElements } from './toContentElements'

import type { DocElement } from './toContentElements'

/** The county, the duchy, the kingdom, and the duke. */
const REGISTER = chainRegister(
  [
    { id: 1, name: 'comté de Nantes' },
    { id: 2, name: 'duché de Bretagne' },
    { id: 3, name: 'royaume de France' },
  ],
  [],
  [{ id: 7, name: 'Alain IV', wikidata: 'Q7' }]
)

/** The sources the export read. */
const SOURCES = new Set(['30'])

/** The duchy under the kingdom since 1100, read in a source, its duke named. */
const DUCHY: DocElement = {
  id: 12,
  territory: 2,
  answersTo: 'suzerain',
  suzerain: { id: 3 },
  nature: 'homage',
  date: { start: { year: 1100 } },
  persons: [{ person: 7 }],
  lines: [{ source: { id: 30 }, where: 'p. 4', quotation: 'hominium', asWritten: null }],
}

describe('toContentElements', () => {
  describe('happy path', () => {
    it('writes an element with its territories by number, its persons named and its lines by source', () => {
      const [written] = toContentElements([DUCHY], REGISTER, SOURCES)

      expect(written).toMatchObject({
        id: '12',
        territory: 2,
        answersTo: 'suzerain',
        suzerain: 3,
        nature: 'homage',
        persons: [{ name: 'Alain IV', wikidata: 'Q7' }],
        lines: [{ source: '30', where: 'p. 4', quotation: 'hominium', asWritten: null }],
      })
      expect(written?.date).toMatchObject({ kind: 'instant', at: { year: 1100 } })
    })
  })

  describe('variants', () => {
    it('writes the colour worn over an element, and no key where there is none (CMS-832)', () => {
      const elements = [{ ...DUCHY, colour: '#7a1f3d' }, DUCHY]
      const [worn, own] = toContentElements(elements, REGISTER, SOURCES)
      expect(worn?.colour).toBe('#7a1f3d')
      expect(own).not.toHaveProperty('colour')
    })

    it('writes a sovereign and an unknown element with no suzerain, an end entered as an interval', () => {
      const written = toContentElements(
        [
          {
            id: 13,
            territory: 3,
            answersTo: 'sovereign',
            nature: 'effective',
            date: { start: { year: 987 }, end: { year: 1108 } },
          },
          {
            id: 14,
            territory: 1,
            answersTo: 'unknown',
            nature: 'effective',
            date: { start: { year: 1000 } },
          },
        ],
        REGISTER,
        SOURCES
      )

      expect(written.map(({ answersTo, suzerain }) => [answersTo, suzerain])).toEqual([
        ['sovereign', null],
        ['unknown', null],
      ])
      expect(written[0]?.date).toMatchObject({
        kind: 'interval',
        from: { year: 987 },
        to: { year: 1108 },
      })
      expect(written[1]?.persons).toEqual([])
    })
  })

  describe('managed errors', () => {
    it.each<[string, DocElement, string]>([
      ['no territory', { ...DUCHY, territory: null }, 'element 12: no territory'],
      [
        'what lies above unknown to the format',
        { ...DUCHY, answersTo: 'liege' },
        'what lies above, "liege"',
      ],
      [
        'a suzerain answer without its suzerain',
        { ...DUCHY, suzerain: null },
        'it answers to a suzerain it does not name',
      ],
      [
        'a territory the export did not read',
        { ...DUCHY, suzerain: 9 },
        'it names territory 9, which the export did not read',
      ],
      ['a nature unknown to the format', { ...DUCHY, nature: 'tribute' }, 'its nature "tribute"'],
      ['no date', { ...DUCHY, date: null }, 'element 12: no date'],
      [
        'a person the export did not read',
        { ...DUCHY, persons: [{ person: 8 }] },
        'it names person 8, which the export did not read',
      ],
      [
        'a line with no source',
        { ...DUCHY, lines: [{ source: null }] },
        'a source line names no source',
      ],
      [
        'a line naming a source the export did not read',
        { ...DUCHY, lines: [{ source: 31 }] },
        'names source 31, which the export did not read',
      ],
    ])('stops the export at an element with %s, naming it', (_case, element, message) => {
      expect(() => toContentElements([element], REGISTER, SOURCES)).toThrow(message)
    })
  })

  describe('unmanaged errors', () => {
    it('stops the export at a date that cannot be read, saying why', () => {
      expect(() =>
        toContentElements([{ ...DUCHY, date: { start: { year: 0 } } }], REGISTER, SOURCES)
      ).toThrow(/element 12:/)
    })
  })

  describe('edge cases', () => {
    it('writes nothing for a base with no element', () => {
      expect(toContentElements([], REGISTER, SOURCES)).toEqual([])
    })
  })
})
