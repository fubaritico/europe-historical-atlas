import { describe, expect, it } from 'vitest'

import { alignMap, alignedTerritory } from './cmsAlignment'

import type { ContentTerritory } from './contentFormat'
import type { YearTerritory } from './yearFormat'

const territory = (
  fields: Partial<YearTerritory> & Pick<YearTerritory, 'id' | 'name'>
): YearTerritory => ({
  rank: 'kingdom',
  status: null,
  suzerain: null,
  existsFrom: null,
  existsTo: null,
  colour: null,
  wikidata: null,
  ...fields,
})

const LEON: ContentTerritory = {
  id: 15,
  name: 'royaume de León',
  wikidata: 'Q199442',
  existsFrom: 910,
  existsTo: 1230,
}
const CASTILE: ContentTerritory = {
  id: 16,
  name: 'royaume de Castille',
  wikidata: 'Q217196',
  existsFrom: null,
  existsTo: null,
}
const ABBASIDS: ContentTerritory = {
  id: 40,
  name: 'califat abbasside',
  wikidata: 'Q12536',
  existsFrom: 750,
  existsTo: 1258,
}
const TERRITORIES = [LEON, CASTILE, ABBASIDS]

describe('cmsAlignment', () => {
  describe('alignMap', () => {
    it('lists a territory with neither a number nor an item the CMS knows as tied to nothing', () => {
      const friesland = territory({ id: 'friesland', name: 'Friesland', wikidata: 'Q1' })

      expect(alignMap([friesland], TERRITORIES).untied).toEqual([
        { id: 'friesland', name: 'Friesland', reason: 'none' },
      ])
    })

    it('lists a territory whose number the CMS no longer has as tied to nothing, its number said', () => {
      const gone = territory({ id: 'gone', name: 'Gone', cmsId: 999 })

      expect(alignMap([gone], TERRITORIES).untied).toEqual([
        { id: 'gone', name: 'Gone', reason: 'missing', cmsId: 999 },
      ])
    })

    it('puts a territory tied by number whose name differs among those to align', () => {
      const leon = territory({
        id: 'leon',
        name: 'Kingdom of León',
        cmsId: 15,
        existsFrom: 910,
        existsTo: 1230,
      })

      const { toAlign, toConfirm } = alignMap([leon], TERRITORIES)

      expect(toAlign).toHaveLength(1)
      expect(toAlign[0]).toMatchObject({ tie: 'number', nameDiffers: true, datesDiffer: [] })
      expect(toConfirm).toEqual([])
    })

    it('puts a territory tied by number whose date differs among those to align', () => {
      const leon = territory({ id: 'leon', name: 'royaume de León', cmsId: 15, existsFrom: 914 })

      expect(alignMap([leon], TERRITORIES).toAlign[0]?.datesDiffer).toEqual([
        'existsFrom',
        'existsTo',
      ])
    })

    it('leaves out a territory tied by number that is the CMS already', () => {
      const leon = territory({
        id: 'leon',
        name: 'royaume de León',
        cmsId: 15,
        existsFrom: 910,
        existsTo: 1230,
      })

      const alignment = alignMap([leon], TERRITORIES)

      expect(alignment.toAlign).toEqual([])
      expect(alignment.toEnterInCms).toEqual([])
    })

    it('puts a territory tied by its Wikidata item only among those to confirm, even when it agrees', () => {
      const buyids = territory({ id: 'buyids', name: 'Buyid Dynasty', wikidata: 'Q12536' })
      const leon = territory({
        id: 'leon',
        name: 'royaume de León',
        wikidata: 'Q199442',
        existsFrom: 910,
        existsTo: 1230,
      })

      const { toConfirm, toAlign } = alignMap([buyids, leon], TERRITORIES)

      expect(toConfirm.map(({ id, tie }) => [id, tie])).toEqual([
        ['buyids', 'wikidata'],
        ['leon', 'wikidata'],
      ])
      expect(toAlign).toEqual([])
    })

    it('lists a date the map gives and the CMS does not as to enter in the CMS, not as a difference', () => {
      const castile = territory({
        id: 'castile',
        name: 'royaume de Castille',
        cmsId: 16,
        existsFrom: 1065,
      })

      const alignment = alignMap([castile], TERRITORIES)

      expect(alignment.toAlign).toEqual([])
      expect(alignment.toEnterInCms[0]?.missingInCms).toEqual(['existsFrom'])
    })

    it('says nothing of a date neither gives', () => {
      const castile = territory({ id: 'castile', name: 'royaume de Castille', cmsId: 16 })

      expect(alignMap([castile], TERRITORIES).toEnterInCms).toEqual([])
    })

    it('reads a territory exported before its dates as giving none', () => {
      const old: ContentTerritory = { id: 7, name: 'Thuringe', wikidata: null }
      const thuringia = territory({ id: 'thuringia', name: 'Thuringe', cmsId: 7, existsTo: 1247 })

      const alignment = alignMap([thuringia], [old])

      expect(alignment.toAlign).toEqual([])
      expect(alignment.toEnterInCms[0]?.missingInCms).toEqual(['existsTo'])
    })

    it('ties by the number before the Wikidata item, the author having chosen it', () => {
      const leon = territory({
        id: 'leon',
        name: 'Kingdom of León',
        wikidata: 'Q12536',
        cmsId: 15,
      })

      expect(alignMap([leon], TERRITORIES).toAlign[0]?.cms.id).toBe(15)
    })

    it('puts among those to align a territory tied by number whose Wikidata item is another territory’s', () => {
      // The trap: its name and dates agree, so only the item tells that the atlas, which ties by item first
      // (`sameTerritory`), would name it after the Abbasids
      const leon = territory({
        id: 'leon',
        name: 'royaume de León',
        wikidata: 'Q12536',
        cmsId: 15,
        existsFrom: 910,
        existsTo: 1230,
      })

      expect(alignMap([leon], TERRITORIES).toAlign[0]).toMatchObject({
        wikidataDiffers: true,
        nameDiffers: false,
        datesDiffer: [],
      })
    })

    it('reads no conflict when either side has no Wikidata item', () => {
      const leon = territory({
        id: 'leon',
        name: 'royaume de León',
        cmsId: 15,
        existsFrom: 910,
        existsTo: 1230,
      })

      expect(alignMap([leon], TERRITORIES).toAlign).toEqual([])
    })
  })

  describe('alignedTerritory', () => {
    it('takes the CMS French name, its number and the dates it gives', () => {
      const leon = territory({
        id: 'leon',
        name: 'Kingdom of León',
        wikidata: 'Q199442',
        existsFrom: 914,
      })

      expect(alignedTerritory(leon, LEON)).toEqual({
        ...leon,
        name: 'royaume de León',
        cmsId: 15,
        existsFrom: 910,
        existsTo: 1230,
      })
    })

    it('keeps a date the CMS does not give', () => {
      const castile = territory({
        id: 'castile',
        name: 'Castile',
        existsFrom: 1065,
        existsTo: 1230,
      })

      expect(alignedTerritory(castile, CASTILE)).toMatchObject({ existsFrom: 1065, existsTo: 1230 })
    })

    it('writes the territory’s Wikidata item over another', () => {
      const leon = territory({
        id: 'leon',
        name: 'Kingdom of León',
        wikidata: 'Q12536',
        cmsId: 15,
      })

      expect(alignedTerritory(leon, LEON).wikidata).toBe('Q199442')
    })

    it('keeps the territory’s item when the territory has none', () => {
      const thuringia = territory({ id: 'thuringia', name: 'Thuringia', wikidata: 'Q1205' })

      expect(
        alignedTerritory(thuringia, { id: 7, name: 'Thuringe', wikidata: null }).wikidata
      ).toBe('Q1205')
    })

    it('leaves the territory it is handed untouched', () => {
      const leon = territory({ id: 'leon', name: 'Kingdom of León' })

      alignedTerritory(leon, LEON)

      expect(leon.name).toBe('Kingdom of León')
    })
  })
})
