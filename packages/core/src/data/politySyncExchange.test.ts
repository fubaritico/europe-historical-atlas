import { describe, expect, it } from 'vitest'

import { mapLinksAbove, syncRequestSchema, syncedPolity } from './politySyncExchange'

import type { YearPolity } from './yearFormat'

/**
 * A polity of the map.
 * @param id - its id
 * @param suzerain - whom it owes, or `null`
 * @param territory - its territory's number, when tied
 * @returns the polity
 */
function polity(id: string, suzerain: string | null, territory?: number): YearPolity {
  return {
    id,
    name: id,
    rank: 'duchy',
    status: null,
    suzerain,
    existsFrom: null,
    existsTo: null,
    colour: null,
    wikidata: null,
    ...(territory === undefined ? {} : { territory }),
  }
}

const EMPIRE = polity('empire', null, 1)
const SICILY = polity('sicily', 'empire', 2)
const CALABRIA = polity('calabria-citra', 'sicily')

describe('mapLinksAbove', () => {
  it('gives the chain above, the highest first', () => {
    expect(mapLinksAbove(CALABRIA, [EMPIRE, SICILY, CALABRIA])).toEqual([
      { territory: 1, above: 'sovereign' },
      { territory: 2, above: 1 },
    ])
  })

  it('says « unknown », never sovereign, over a suzerain whose own is not tied', () => {
    expect(mapLinksAbove(CALABRIA, [polity('empire', null), SICILY, CALABRIA])).toEqual([
      { territory: 2, above: 'unknown' },
    ])
  })

  it('gives nothing for a sovereign, nor under a suzerain not tied', () => {
    expect(mapLinksAbove(EMPIRE, [EMPIRE])).toEqual([])
    expect(mapLinksAbove(CALABRIA, [polity('sicily', null), CALABRIA])).toEqual([])
  })

  it('stops at a loop a file may hold', () => {
    const a = polity('a', 'b', 1)
    const b = polity('b', 'a', 2)
    expect(mapLinksAbove(a, [a, b])).toEqual([{ territory: 2, above: 1 }])
  })
})

describe('syncedPolity', () => {
  const MAP = [EMPIRE, SICILY, CALABRIA]

  it('writes the values picked, the suzerain by its id on the map', () => {
    expect(
      syncedPolity(SICILY, MAP, { name: 'royaume de Sicile', existsTo: 1816, suzerain: 1 }, 2)
    ).toEqual({ ...SICILY, name: 'royaume de Sicile', existsTo: 1816, suzerain: 'empire' })
  })

  it('ties a polity that carried no number, whatever was picked', () => {
    expect(syncedPolity(CALABRIA, MAP, {}, 513).territory).toBe(513)
  })

  it('leaves another number the polity carries unless the CMS’s is picked', () => {
    expect(syncedPolity(SICILY, MAP, {}, 9).territory).toBe(2)
    expect(syncedPolity(SICILY, MAP, { territory: 9 }, 9).territory).toBe(9)
  })

  it('empties a value, the short name by its absence', () => {
    const named = { ...SICILY, shortName: 'Sicile', existsFrom: 1130 }
    const emptied = syncedPolity(named, MAP, { shortName: null, existsFrom: null }, 2)
    expect(emptied).not.toHaveProperty('shortName')
    expect(emptied.existsFrom).toBeNull()
    expect(syncedPolity(named, MAP, {}, 2).shortName).toBe('Sicile')
  })

  it('writes and empties the English short name apart from the French one', () => {
    const named = { ...SICILY, shortName: 'Sicile' }
    const english = syncedPolity(named, MAP, { nameEn: 'Kingdom of Sicily' }, 2)
    expect(english).toEqual({ ...named, nameEn: 'Kingdom of Sicily' })
    expect(syncedPolity(english, MAP, { nameEn: null }, 2)).toEqual(named)
    const both = syncedPolity(named, MAP, { shortNameEn: 'Sicily' }, 2)
    expect(both).toEqual({ ...named, shortNameEn: 'Sicily' })
    expect(syncedPolity(both, MAP, { shortNameEn: null }, 2)).toEqual(named)
  })
})

describe('syncRequestSchema', () => {
  const REQUEST = {
    year: 1500,
    map: '1500',
    values: { name: 'Calabre', existsTo: null, suzerain: 2 },
    above: [{ territory: 2, above: 'sovereign' }],
  }

  it('reads a request that names some of the fields', () => {
    expect(syncRequestSchema.safeParse(REQUEST).data).toEqual(REQUEST)
  })

  it('refuses a value of another kind than its field’s, and the year 0', () => {
    for (const values of [
      { suzerain: '2' },
      { suzerain: null },
      { existsFrom: '1130' },
      { name: 4 },
    ])
      expect(syncRequestSchema.safeParse({ ...REQUEST, values }).success).toBe(false)
    expect(syncRequestSchema.safeParse({ ...REQUEST, year: 0 }).success).toBe(false)
  })

  it('refuses a field that is none of the dialogue’s', () => {
    expect(syncRequestSchema.safeParse({ ...REQUEST, values: { id: 4 } }).success).toBe(false)
  })
})
