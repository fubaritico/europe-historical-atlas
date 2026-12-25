import { describe, expect, it } from 'vitest'

import { momentText } from './momentText'
import { proposalsOf } from './proposals'

import type { WikidataTerritory } from '../../../wikidata/wikidataTerritory'
import type { HistoricalMoment } from '@europe-historical-atlas/core/time/historicalDate'

const moment = (year: number, over: Partial<HistoricalMoment> = {}): HistoricalMoment => ({
  year,
  month: null,
  day: null,
  calendar: null,
  circa: false,
  margin: null,
  ...over,
})
const ITEM: WikidataTerritory = {
  wikidata: 'Q1649871',
  name: 'Royaume de Pologne',
  label: 'Royaume de Pologne',
  description: null,
  existsFrom: moment(1386, { month: 3, day: 4, calendar: 'julian' }),
  existsTo: moment(1569),
  datedByDescription: false,
  vassalState: false,
  notASubject: null,
  wikipedia: { fr: null, en: null },
}
const NOTHING = {
  year: undefined,
  month: undefined,
  day: undefined,
  circa: undefined,
  margin: undefined,
}

describe('momentText', () => {
  it.each([
    [moment(1569), '1569'],
    [moment(1386, { month: 3, day: 4 }), '4 mars 1386'],
    [moment(1569, { month: 7, day: 1 }), '1er juillet 1569'],
    [moment(1050, { circa: true, margin: 50 }), 'vers 1050 (± 50 ans)'],
    [moment(-44), '44 av. J.-C.'],
    // Half typed
    [moment(1386, { month: 13, day: 4 }), '1386'],
    [moment(1386, { day: 4 }), '1386'],
  ])('writes %o', (value, text) => {
    expect(momentText(value)).toBe(text)
  })
})

const linesOf = (held: Parameters<typeof proposalsOf>[0], item = ITEM) =>
  proposalsOf(held, item).map(({ field, shown, held: now, agrees }) => [field, shown, now, agrees])

describe('proposalsOf', () => {
  it('gives a line to each value, beside what the form holds', () => {
    const held = {
      name: 'royaume de Pologne',
      existsFrom: NOTHING,
      existsTo: { ...NOTHING, year: 1572, month: null, day: null },
    }
    expect(linesOf(held)).toEqual([
      ['name', 'Royaume de Pologne', 'royaume de Pologne', false],
      ['existsFrom', '4 mars 1386', null, false],
      ['existsTo', '1569', '1572', false],
    ])
  })

  it('agrees on the very same value, the day included', () => {
    const held = {
      name: 'Royaume de Pologne',
      existsFrom: { ...NOTHING, year: 1386, month: 3, day: 4 },
      existsTo: { ...NOTHING, year: 1569, month: 7, day: 1 },
    }
    expect(linesOf(held).map((line) => line[3])).toEqual([true, true, false])
  })

  it('tells an exact year from the same one estimated', () => {
    const estimated = {
      ...ITEM,
      existsFrom: null,
      existsTo: moment(1050, { circa: true, margin: 50 }),
    }
    const held = {
      name: 'Royaume de Pologne',
      existsFrom: NOTHING,
      existsTo: { ...NOTHING, year: 1050 },
    }
    expect(linesOf(held, estimated)[1]).toEqual(['existsTo', 'vers 1050 (± 50 ans)', '1050', false])
  })

  it('proposes nothing where Wikidata says nothing', () => {
    const silent = { ...ITEM, name: null, existsFrom: null, existsTo: null }
    expect(linesOf({ name: 'x', existsFrom: NOTHING, existsTo: NOTHING }, silent)).toEqual([])
  })
})
