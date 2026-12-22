import { describe, expect, it } from 'vitest'

import {
  EMPTY_MOMENT,
  emptyCommunity,
  emptyTestimony,
  momentValues,
  readNumber,
  sheetBody,
  sheetValues,
  testimonyBody,
} from './sheetValues'

/** Rome's sheet as Payload hands it to the view. */
const saved = {
  id: 1,
  place: 5,
  date: {
    start: { year: 1100, month: null, day: null, circa: false, margin: null, calendar: 'julian' },
    end: { year: null, month: null, day: null, circa: null, margin: null, calendar: null },
  },
  importance: 'capital',
}

describe('sheetValues', () => {
  describe('happy path', () => {
    it('reads a saved sheet into the form, its place named', () => {
      expect(sheetValues(saved, 'Rome')).toEqual({
        place: { id: 5, name: 'Rome' },
        date: { start: { ...EMPTY_MOMENT, year: '1100' }, end: EMPTY_MOMENT },
        importance: 'capital',
        reasons: [],
        testimonies: [],
        communities: [],
        underAuthorityOf: null,
        holderPerson: null,
        periodName: null,
        holderName: '',
        holderQid: '',
        showInAtlas: false,
      })
    })

    // CMS-391: the box as the base holds it, a new sheet unticked.
    it('reads a sheet ticked « show in the atlas » as ticked, and sends it back so', () => {
      const values = sheetValues({ ...saved, showInAtlas: true }, 'Rome')
      expect([values.showInAtlas, sheetBody(values).showInAtlas]).toEqual([true, true])
    })

    it('starts a new sheet unticked', () => {
      expect(sheetValues({}, null).showInAtlas).toBe(false)
    })

    it('sends back what it read, to the field', () => {
      expect(sheetBody(sheetValues(saved, 'Rome'))).toEqual({
        place: 5,
        date: {
          start: saved.date.start,
          end: { ...saved.date.end, circa: false, calendar: 'julian' },
        },
        importance: 'capital',
        reasons: [],
        testimonies: [],
        communities: [],
        underAuthorityOf: null,
        holderPerson: null,
        periodName: null,
        holderName: null,
        holderQid: null,
        showInAtlas: false,
      })
    })
  })

  describe('variants', () => {
    // CMS-778: the territory and the person, by their ids alone — Payload's own fields read their names.
    it('reads a populated territory and person as their ids, and sends back their ids, never a title', () => {
      const values = sheetValues(
        { ...saved, underAuthorityOf: { id: 9 }, holderPerson: { id: 4 }, holderTitle: 3 },
        'Rome'
      )
      const body = sheetBody(values)
      expect([
        values.underAuthorityOf,
        values.holderPerson,
        body.underAuthorityOf,
        body.holderPerson,
      ]).toEqual([9, 4, 9, 4])
      expect(body).not.toHaveProperty('holderTitle')
    })

    it('reads a populated place by its id', () => {
      expect(sheetValues({ ...saved, place: { id: 5, name: 'Rome' } }, 'Rome').place).toEqual({
        id: 5,
        name: 'Rome',
      })
    })

    it('reads every part of an end', () => {
      expect(
        momentValues({ year: -50, month: 3, day: 15, circa: true, margin: 2, calendar: 'julian' })
      ).toEqual({
        year: '-50',
        month: '3',
        day: '15',
        circa: true,
        margin: '2',
        calendar: 'julian',
      })
    })

    it('reads the reasons and a saved line — its row id, its source named, its value — and sends them back', () => {
      const row = {
        id: 'r1',
        source: 4,
        subject: 'population',
        population: 35000,
        importance: null,
        reason: null,
        confession: null,
        holderName: null,
        holderQid: null,
        holderAsWritten: null,
        byDistrict: false,
        where: 'p. 12',
        quotation: null,
      }
      const values = sheetValues({ ...saved, reasons: [1, { id: 2 }], testimonies: [row] }, 'Rome')
      expect(values.reasons).toEqual([1, 2])
      expect(values.testimonies).toEqual([
        {
          key: 'r1',
          rowId: 'r1',
          source: 4,
          subject: 'population',
          population: '35000',
          importance: '',
          reason: null,
          confession: null,
          holderName: '',
          holderQid: '',
          holderAsWritten: '',
          byDistrict: false,
          where: 'p. 12',
          quotation: '',
        },
      ])
      expect(sheetBody(values).testimonies).toEqual([row])
    })

    it('reads the holder and a quoted line naming it, and sends them back', () => {
      const row = {
        id: 'r2',
        source: 4,
        subject: 'holder',
        population: null,
        importance: null,
        reason: null,
        confession: null,
        holderName: 'Republic of Venice',
        holderQid: 'Q4948',
        holderAsWritten: 'Venetici',
        // CMS-507: a holder inferred from the district keeps its mark through the form
        byDistrict: true,
        where: 'p. 33',
        quotation: 'in the name of the emperor',
      }
      const doc = {
        ...saved,
        testimonies: [row],
        holderName: 'Republic of Venice',
        holderQid: 'Q4948',
        showInAtlas: false,
      }
      const values = sheetValues(doc, 'Zadar')
      expect([values.holderName, values.holderQid]).toEqual(['Republic of Venice', 'Q4948'])
      const body = sheetBody(values)
      expect([body.holderName, body.holderQid]).toEqual(['Republic of Venice', 'Q4948'])
      expect(body.testimonies).toEqual([row])
    })

    it('sends a holder left blank as none, and a line’s holder only when it speaks of one', () => {
      const values = { ...sheetValues({}, null), holderName: '  ', holderQid: '' }
      expect(sheetBody(values)).toMatchObject({ holderName: null, holderQid: null })
      const line = {
        ...emptyTestimony(),
        subject: 'population' as const,
        holderName: 'Venice',
        holderAsWritten: 'Venetici',
      }
      expect(testimonyBody({ ...line, byDistrict: true })).toMatchObject({
        holderName: null,
        holderQid: null,
        holderAsWritten: null,
        byDistrict: false,
      })
    })

    it('cuts the blanks around a typed holder and its id, never around a quotation', () => {
      const values = {
        ...sheetValues({}, null),
        holderName: ' Venise ',
        holderQid: 'Q4948 ',
        showInAtlas: false,
      }
      expect(sheetBody(values)).toMatchObject({ holderName: 'Venise', holderQid: 'Q4948' })
      const line = {
        ...emptyTestimony(),
        subject: 'holder' as const,
        holderQid: ' Q4948',
        holderAsWritten: ' Venetici ',
        quotation: ' « in the name » ',
      }
      expect(testimonyBody(line)).toMatchObject({
        holderQid: 'Q4948',
        holderAsWritten: 'Venetici',
        quotation: ' « in the name » ',
      })
    })

    it('sends only the value a line’s subject names, the others null', () => {
      const line = {
        ...emptyTestimony(),
        subject: 'reason' as const,
        population: '12',
        reason: 2,
        confession: null,
        where: ' ',
      }
      expect(testimonyBody(line)).toMatchObject({
        population: null,
        importance: null,
        reason: 2,
        confession: null,
        where: null,
      })
    })

    // CMS-433: a saved community and its line read into the form and sent back as they were.
    it('reads a community and the line naming it — row ids, confession, weight, mark — and sends them back', () => {
      const saved = {
        testimonies: [{ id: 'r2', source: 4, subject: 'community', confession: 9 }],
        communities: [
          { id: 'c1', confession: { id: 9 }, weight: 'dominant', weightAttested: true },
        ],
      }
      const values = sheetValues(saved, null)
      const body = sheetBody(values)
      expect([values.communities[0], body.communities, body.testimonies[0]?.confession]).toEqual([
        { key: 'c1', rowId: 'c1', confession: 9, weight: 'dominant', weightAttested: true },
        [{ id: 'c1', confession: 9, weight: 'dominant', weightAttested: true }],
        9,
      ])
    })

    it('starts a new community with no confession, no weight, its weight supposed', () => {
      expect(emptyCommunity()).toMatchObject({
        confession: null,
        weight: '',
        weightAttested: false,
      })
    })

    it('keeps a confession only on a line about a community', () => {
      const line = { ...emptyTestimony(), subject: 'reason' as const, reason: 2, confession: 9 }
      expect(testimonyBody(line).confession).toBeNull()
    })
  })

  describe('managed errors', () => {
    it('starts a new sheet empty', () => {
      expect(sheetValues({}, null)).toEqual({
        place: null,
        date: { start: EMPTY_MOMENT, end: EMPTY_MOMENT },
        importance: '',
        reasons: [],
        testimonies: [],
        communities: [],
        underAuthorityOf: null,
        holderPerson: null,
        periodName: null,
        holderName: '',
        holderQid: '',
        showInAtlas: false,
      })
    })

    it('sends no place and no importance as null, for the server to refuse', () => {
      expect(sheetBody(sheetValues({}, null))).toMatchObject({
        place: null,
        importance: null,
      })
    })
  })

  describe('unmanaged errors', () => {
    it('shows no place when its name could not be read', () => {
      expect(sheetValues(saved, null).place).toBeNull()
    })
  })

  describe('edge cases', () => {
    it('reads an empty input as no value, and keeps a fraction for the rules to refuse', () => {
      expect(readNumber('')).toBeNull()
      expect(readNumber('  ')).toBeNull()
      expect(readNumber('1100.5')).toBe(1100.5)
    })
  })
})
