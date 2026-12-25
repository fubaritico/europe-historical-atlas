import { describe, expect, it } from 'vitest'

import { cmsNameOf } from './cmsName'

describe('cmsNameOf', () => {
  it('tells two territories of one name apart by their years', () => {
    const name = 'royaume de Pologne'
    expect([
      cmsNameOf({ name, existsFrom: 1138, existsTo: 1320 }),
      cmsNameOf({ name, existsFrom: 1386, existsTo: 1569 }),
    ]).toEqual(['royaume de Pologne 1138-1320', 'royaume de Pologne 1386-1569'])
  })

  it.each([
    [{ name: 'royaume de Pologne' }, 'royaume de Pologne'],
    [{ name: ' royaume de Pologne ', existsFrom: null, existsTo: null }, 'royaume de Pologne'],
    [{ name: 'Jersey', existsFrom: 1651 }, 'Jersey 1651-?'],
    [{ name: 'comté de Küküllő', existsFrom: null, existsTo: 1876 }, 'comté de Küküllő ?-1876'],
    [{ name: 'Mazovie', existsFrom: -44, existsTo: 12 }, 'Mazovie 44 av. J.-C.-12'],
  ])('names %o', (territory, expected) => {
    expect(cmsNameOf(territory)).toBe(expected)
  })
})
