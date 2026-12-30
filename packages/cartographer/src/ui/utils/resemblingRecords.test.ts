import { describe, expect, it } from 'vitest'

import { territoryNames } from '@europe-historical-atlas/core/data/similarTerritories'

import { resemblingRecords } from './resemblingRecords'

import type { WikidataView } from './wikidataView'

/** Thuringia in the CMS, tied to no item. */
const THURINGIA = {
  id: 42,
  name: 'Thuringia',
  wikidata: null,
}

/** The CMS's names. */
const NAMES = territoryNames([THURINGIA])

/** No Wikidata item typed. */
const NOTHING_READ: WikidataView = { kind: 'none' }

/** A polity whose French name has no word of the record's. */
const DRAFT = { name: 'Landgraviat', nameEn: '', territory: null, wikidata: '' }

describe('resemblingRecords', () => {
  // CARTO-843: the English name on the map keeps a record from being created twice
  it('finds a record by the English name alone', () => {
    expect(resemblingRecords(DRAFT, NOTHING_READ, NAMES)).toEqual([])
    expect(resemblingRecords({ ...DRAFT, nameEn: 'Thuringia' }, NOTHING_READ, NAMES)).toEqual([
      THURINGIA,
    ])
  })

  it('looks at no name once a territory is tied', () => {
    const tied = { ...DRAFT, nameEn: 'Thuringia', territory: '42' }
    expect(resemblingRecords(tied, NOTHING_READ, NAMES)).toEqual([])
  })
})
