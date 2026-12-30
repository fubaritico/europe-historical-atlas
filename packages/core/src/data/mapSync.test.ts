import { describe, expect, it } from 'vitest'

import { differencesLeft, mapDifferences, pickCount, pickForAll, picksHeld } from './mapSync'

import type { SyncTerritory } from './territorySync'
import type { YearTerritory } from './yearFormat'

/**
 * A territory of the map.
 * @param id - its id, its name too
 * @param record - its record's number
 * @param fields - what it says beside
 * @returns the territory
 */
function territory(id: string, record: number, fields: Partial<YearTerritory> = {}): YearTerritory {
  return {
    id,
    name: id,
    rank: 'duchy',
    status: null,
    suzerain: null,
    existsFrom: null,
    existsTo: null,
    colour: null,
    wikidata: null,
    cmsId: record,
    ...fields,
  }
}

/**
 * A record of the CMS that says what {@link territory} says.
 * @param id - its number
 * @param name - its name
 * @param fields - what it says otherwise
 * @returns the record
 */
function record(id: number, name: string, fields: Partial<SyncTerritory> = {}): SyncTerritory {
  return {
    id,
    name,
    kind: 'duchy',
    wikidata: null,
    existsFrom: null,
    existsTo: null,
    shortName: null,
    nameEn: null,
    shortNameEn: null,
    colour: null,
    suzerain: 'sovereign',
    suzerainName: null,
    ...fields,
  }
}

const MAP = [
  territory('milan', 1),
  territory('ferrara', 2, { existsFrom: 1264 }),
  territory('modena', 3, { existsFrom: 1288 }),
]
const CMS = [
  record(1, 'milan'),
  record(2, 'ferrara', { existsFrom: 1471 }),
  record(3, 'modena', { suzerain: null }),
]
const DIFFERENCES = mapDifferences(MAP, CMS)

describe('mapDifferences', () => {
  it('lists the territories that differ, each with the fields that do', () => {
    expect(
      DIFFERENCES.map(({ territory: id, rows }) => [id, rows.map(({ field }) => field)])
    ).toEqual([
      ['ferrara', ['existsFrom']],
      ['modena', ['existsFrom', 'suzerain']],
    ])
  })

  it('leaves out a territory tied to no territory', () => {
    expect(mapDifferences([territory('nowhere', 99)], CMS)).toEqual([])
  })
})

describe('pickForAll', () => {
  it('picks a side for every territory, never an empty one', () => {
    const picks = pickForAll({}, DIFFERENCES, 'existsFrom', 'cms')
    expect(picks).toEqual({ ferrara: { existsFrom: 'cms' }, modena: {} })
    expect(pickCount(picks)).toBe(1)
  })

  it('never frees a vassal because the CMS does not know its suzerain', () => {
    expect(pickForAll({}, DIFFERENCES, 'suzerain', 'cms')).toEqual({ modena: {} })
  })

  it('picks no suzerain the other side cannot name yet', () => {
    const vassal = territory('mantua', 4, { suzerain: 'untied' })
    const suzerain = { ...territory('untied', 5) }
    delete suzerain.cmsId
    const differences = mapDifferences([suzerain, vassal], [record(4, 'mantua')])
    expect(pickForAll({}, differences, 'suzerain', 'map')).toEqual({ mantua: {} })
  })

  it('keeps the other fields’ picks, and takes the field’s back with no side', () => {
    const picks = pickForAll(
      { modena: { suzerain: 'map' }, ferrara: { existsFrom: 'map' } },
      DIFFERENCES,
      'existsFrom',
      null
    )
    expect(picks).toEqual({ modena: { suzerain: 'map' }, ferrara: {} })
  })
})

describe('differencesLeft', () => {
  it('takes the fields written out, and keeps those of the same territory left unpicked', () => {
    const picks = { modena: { existsFrom: 'map' }, ferrara: { existsFrom: 'map' } } as const
    const left = differencesLeft(DIFFERENCES, picks, new Set(['modena']))
    expect(left.map(({ territory: id, rows }) => [id, rows.map(({ field }) => field)])).toEqual([
      ['ferrara', ['existsFrom']],
      ['modena', ['suzerain']],
    ])
  })

  it('takes out a territory with nothing left', () => {
    const picks = { ferrara: { existsFrom: 'cms' } } as const
    const left = differencesLeft(DIFFERENCES, picks, new Set(['ferrara']))
    expect(left.map(({ territory: id }) => id)).toEqual(['modena'])
  })
})

describe('picksHeld', () => {
  it('drops the pick of a field no longer listed, and of a territory gone from the list', () => {
    const picks = { ferrara: { existsFrom: 'cms', name: 'map' }, milan: { name: 'cms' } } as const
    const held = picksHeld(picks, DIFFERENCES)
    expect(held.ferrara).toEqual({ existsFrom: 'cms' })
    expect(pickCount(held)).toBe(1)
  })

  it('drops the pick of a suzerain the other side can no longer name', () => {
    const vassal = territory('mantua', 4)
    const [undrawn] = mapDifferences([vassal], [record(4, 'mantua', { suzerain: 77 })])
    if (undrawn === undefined) throw new Error('fixture: no difference')
    expect(pickCount(picksHeld({ mantua: { suzerain: 'cms' } }, [undrawn]))).toBe(0)
  })
})
