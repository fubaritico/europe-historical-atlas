import { describe, expect, it } from 'vitest'

import { territoryOptions } from './territoryOptions'

const poland = (id: number, existsFrom: number | null, existsTo: number | null) => ({
  id,
  name: 'royaume de Pologne',
  wikidata: null,
  existsFrom,
  existsTo,
})
const OPTIONS = territoryOptions(
  [poland(942, 1138, 1320), poland(1599, 1386, 1569), poland(7, null, null)],
  ({ name, id }) => `${name} — CMS ID ${id}`
)

describe('territoryOptions', () => {
  it('writes the CMS name, the whole name where no year is known', () => {
    expect(OPTIONS.map(({ value, label }) => [value, label])).toEqual([
      ['942', 'royaume de Pologne 1138-1320 — CMS ID 942'],
      ['1599', 'royaume de Pologne 1386-1569 — CMS ID 1599'],
      ['7', 'royaume de Pologne — CMS ID 7'],
    ])
  })
})
