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

    // CARTO-840, the dev's trial: « Périgordo » entered, « Périgord » written in the English atlas.
    it('writes beside the name the short name entered in its language', () => {
      const both = { ...champagne, shortName: 'La Champagne', shortNameEn: 'Champ' }
      expect(politiesInLanguage([both], TERRITORIES, 'fr')).toEqual([
        { ...champagne, name: 'Comté de Champagne', shortName: 'La Champagne' },
      ])
      expect(politiesInLanguage([both], TERRITORIES, 'en')).toEqual([
        { ...champagne, shortName: 'Champ' },
      ])
    })

    it('writes the CMS’s short name of the language where the map gives none, the map’s first', () => {
      const territories = TERRITORIES.map((territory) => ({
        ...territory,
        shortNames: [
          { language: 'fr' as const, form: 'Champagne fr' },
          { language: 'en' as const, form: 'Champagne en' },
        ],
      }))
      const short = (polity: typeof champagne & { shortNameEn?: string }, language: 'fr' | 'en') =>
        politiesInLanguage([polity], territories, language)[0]
      expect(short(champagne, 'fr')).toHaveProperty('shortName', 'Champagne fr')
      expect(short(champagne, 'en')).toHaveProperty('shortName', 'Champagne en')
      expect(short({ ...champagne, shortNameEn: 'Champ' }, 'en')).toHaveProperty(
        'shortName',
        'Champ'
      )
    })

    it('never writes a French short name beside an English name, nor the reverse', () => {
      const [english] = politiesInLanguage([{ ...champagne, shortName: 'X' }], TERRITORIES, 'en')
      const [french] = politiesInLanguage([{ ...champagne, shortNameEn: 'X' }], TERRITORIES, 'fr')
      expect(english).not.toHaveProperty('shortName')
      expect(french).not.toHaveProperty('shortName')
    })

    it('keeps the French short name beside a French name written for want of an English one', () => {
      const [written] = politiesInLanguage(
        [{ ...thuringia, shortName: 'Thür.' }],
        TERRITORIES,
        'en'
      )
      expect(written).toMatchObject({ name: 'Thuringe', shortName: 'Thür.' })
    })

    it('writes the one short name there is for a country tied to no territory', () => {
      const [french] = politiesInLanguage([{ ...friesland, shortName: 'Frise' }], TERRITORIES, 'en')
      const [english] = politiesInLanguage([{ ...friesland, shortNameEn: 'Frisia' }], [], 'fr')
      expect(french).toHaveProperty('shortName', 'Frise')
      expect(english).toEqual({ ...friesland, shortName: 'Frisia' })
    })

    // CARTO-843: the map's own English name, for a country the CMS does not name
    it('writes the map’s English name to an English reader of a country tied to no territory', () => {
      const both = { ...friesland, name: 'Frise', nameEn: 'Friesland', shortName: 'Fr.' }
      expect(politiesInLanguage([both], TERRITORIES, 'en')).toEqual([
        { ...friesland, name: 'Friesland' },
      ])
      expect(politiesInLanguage([both], TERRITORIES, 'fr')).toEqual([
        { ...friesland, name: 'Frise', shortName: 'Fr.' },
      ])
      expect(polityNaming(both, TERRITORIES, 'en')).toEqual({ name: 'Friesland', origin: 'map' })
    })

    it('passes the CMS’s English name before the map’s, which never goes further', () => {
      expect(politiesInLanguage([{ ...champagne, nameEn: 'X' }], TERRITORIES, 'en')).toEqual(
        politiesInLanguage([champagne], TERRITORIES, 'en')
      )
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
