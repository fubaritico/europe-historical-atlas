import { describe, expect, it } from 'vitest'

import { withMapName } from './titleFormat'

describe('withMapName', () => {
  it('writes the name the map gives the territory after it', () => {
    expect(withMapName('royaume de France', 'France')).toBe('royaume de France (France)')
  })

  it('keeps a territory the map draws none of as it is, its comma included', () => {
    expect(withMapName('comté de Toulouse, Rouergue', null)).toBe('comté de Toulouse, Rouergue')
  })
})
