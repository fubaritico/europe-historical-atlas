import { describe, expect, it } from 'vitest'

import {
  namesToFill,
  politiesInLanguage,
  polityNaming,
  territoryForms,
  territoryOf,
} from './polityName'

import type { ContentTerritory } from './contentFormat'
import type { NamedPolity } from './polityName'

const CHAMPAGNE: ContentTerritory = {
  id: 130,
  name: 'comté de Champagne',
  wikidata: 'Q546266',
  names: [{ language: 'en', form: 'County of Champagne' }],
}
const THURINGIA: ContentTerritory = { id: 367, name: 'Thuringe', wikidata: null, names: [] }
const TERRITORIES = [CHAMPAGNE, THURINGIA]

const champagne: NamedPolity = {
  id: 'county-of-champagne',
  name: 'County of Champagne',
  wikidata: 'Q546266',
}
const thuringia: NamedPolity = {
  id: 'thuringia',
  name: 'Thuringia',
  wikidata: null,
  territory: 367,
}
const friesland: NamedPolity = { id: 'friesland', name: 'Friesland', wikidata: null }

describe('polityName', () => {
  describe('happy path', () => {
    it('names a country by its territory, in the reader’s language', () => {
      expect(polityNaming(champagne, TERRITORIES, 'fr')).toEqual({
        name: 'Comté de Champagne',
        origin: 'territory',
      })
      expect(polityNaming(champagne, TERRITORIES, 'en')).toEqual({
        name: 'County of Champagne',
        origin: 'territory',
      })
    })

    it('finds nothing to fill on a map wholly named', () => {
      expect(namesToFill([champagne, thuringia], TERRITORIES, 'fr')).toEqual([])
    })
  })

  describe('variants', () => {
    it('ties a country with no Wikidata id to its territory by the CMS’s number', () => {
      expect(territoryOf(thuringia, TERRITORIES)).toBe(THURINGIA)
      expect(polityNaming(thuringia, TERRITORIES, 'fr').name).toBe('Thuringe')
    })

    it('writes the French name of a territory nobody named in the reader’s language, and says so', () => {
      expect(polityNaming(thuringia, TERRITORIES, 'en')).toEqual({
        name: 'Thuringe',
        origin: 'territory-fallback',
      })
    })

    // The dev, 2026-12-04: the page's language, then English, then French
    it('writes the English name before the French one for a language nobody wrote', () => {
      expect(polityNaming(champagne, TERRITORIES, 'de')).toEqual({
        name: 'County of Champagne',
        origin: 'territory-fallback',
      })
      expect(polityNaming(thuringia, TERRITORIES, 'de').name).toBe('Thuringe')
    })

    it('renames the map’s countries in the reader’s language, an English short name set aside in French', () => {
      const entered = { ...champagne, shortName: 'Champagne (en)' }
      const kept = { ...friesland, shortName: 'Frisia' }
      expect(politiesInLanguage([entered, kept], TERRITORIES, 'fr')).toEqual([
        { id: 'county-of-champagne', name: 'Comté de Champagne', wikidata: 'Q546266' },
        kept,
      ])
    })

    // CARTO-836, the dev: « même quand je le déclare dans le champ ».
    it('keeps the short name entered when the map and the reader share the language', () => {
      const cologne = { ...champagne, name: 'comté de Champagne', shortName: 'La Champagne' }
      const [french] = politiesInLanguage([cologne], TERRITORIES, 'fr')
      expect(french).toMatchObject({ name: 'Comté de Champagne', shortName: 'La Champagne' })
      const [english] = politiesInLanguage([cologne], TERRITORIES, 'en')
      expect(english).not.toHaveProperty('shortName')
      expect(politiesInLanguage([{ ...champagne, shortName: 'Champ' }], TERRITORIES, 'en')).toEqual(
        [{ ...champagne, shortName: 'Champ' }]
      )
    })

    it('reads a name its territory does not repeat as English on « of », as French otherwise', () => {
      const renamed = { ...thuringia, name: 'pays de Thuringe', shortName: 'Thür.' }
      const english = { ...thuringia, name: 'Land of Thuringia', shortName: 'Thuringia' }
      const [kept, dropped] = politiesInLanguage([renamed, english], TERRITORIES, 'fr')
      expect(kept).toHaveProperty('shortName', 'Thür.')
      expect(dropped).not.toHaveProperty('shortName')
    })

    it('writes the map’s own name for a country tied to no territory, and says so', () => {
      expect(polityNaming(friesland, TERRITORIES, 'fr')).toEqual({
        name: 'Friesland',
        origin: 'map',
      })
    })

    it('lists what is still to translate or to tie, in the map’s order', () => {
      expect(namesToFill([champagne, thuringia, friesland], TERRITORIES, 'en')).toEqual([
        { id: 'thuringia', written: 'Thuringe', origin: 'territory-fallback' },
        { id: 'friesland', written: 'Friesland', origin: 'map' },
      ])
    })
  })

  // L3–L4: N/A — pure readings of a checked year and a checked export; what is missing is an answer, named above.
  describe('edge cases', () => {
    it('never ties two countries with different Wikidata ids, whatever their numbers', () => {
      const other: NamedPolity = { id: 'x', name: 'X', wikidata: 'Q1', territory: 130 }
      expect(territoryOf(other, TERRITORIES)).toBeNull()
    })

    it('reads no name in another language from a territory of an export written before them', () => {
      expect(territoryForms({ name: 'Thuringe' })).toEqual([{ language: 'fr', form: 'Thuringe' }])
    })

    it('finds no territory in an export that holds none', () => {
      expect(territoryOf(champagne, [])).toBeNull()
      expect(namesToFill([champagne], [], 'fr')).toEqual([
        { id: 'county-of-champagne', written: 'County of Champagne', origin: 'map' },
      ])
    })
  })
})
