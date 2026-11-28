import { describe, expect, it } from 'vitest'

import { keyIds, territoryKey } from './holderMatch'

// CARTO-591, the dev, 2026-11-28: « le CMS id pris en compte si pas de wikidata ID … partout dans le code ».
describe('holderMatch', () => {
  describe('happy path', () => {
    it('keys a territory by both its ids, and reads them back', () => {
      const key = territoryKey({ wikidata: 'Q2110', territory: 412 })

      expect(key).toBe('wd:Q2110|terr:412')
      expect(keyIds(key ?? '')).toEqual({ wikidata: 'Q2110', territory: 412 })
    })
  })

  describe('variants', () => {
    it('keys a territory by its Wikidata id alone, or its number alone', () => {
      expect(territoryKey({ wikidata: 'Q12548' })).toBe('wd:Q12548')
      expect(territoryKey({ wikidata: null, territory: 7 })).toBe('terr:7')
    })

    it('reads a key kept from before, the Wikidata id alone', () => {
      expect(keyIds('wd:Q12548')).toEqual({ wikidata: 'Q12548' })
    })
  })

  describe('managed errors', () => {
    it('keys nothing for a territory with neither id', () => {
      expect(territoryKey({ wikidata: null })).toBeNull()
    })

    it('reads no territory in a name’s key or « Sans détenteur »', () => {
      expect(keyIds('name:Seigneurie de Montfort')).toBeNull()
      expect(keyIds('none')).toBeNull()
    })
  })

  describe('unmanaged errors', () => {
    it('reads no territory in a key whose number is not one', () => {
      expect(keyIds('terr:0')).toBeNull()
      expect(keyIds('terr:abc')).toBeNull()
      expect(keyIds('wd:')).toBeNull()
    })
  })

  describe('edge cases', () => {
    it('reads no territory in a key one of whose parts is a name', () => {
      expect(keyIds('wd:Q12548|name:Empire')).toBeNull()
    })
  })
})
