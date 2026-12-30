import { describe, expect, it } from 'vitest'

import { cloneYearDocument } from '../data/yearDocument'

import { copyTerritories } from './clipboard'
import { AQUITAINE_IDENTITY, sharedBorderDocument } from './documentFixtures'
import { pasteSheet, sheetDifferences } from './pasteSheet'

import type { CopiedTerritory } from './clipboard'

// s22-copy-paste.md, « # 3 — a sheet onto an existing territory ». The fixture holds France and the Empire; the copy is
// France's sheet, changed, as it might stand in another map.

/**
 * France's sheet as another map has it: another rank, a colour, dates.
 * @param changes - what differs from the fixture's France
 * @returns the copied territory
 */
function franceElsewhere(changes: Partial<CopiedTerritory['territory']> = {}): CopiedTerritory {
  const copied = copyTerritories(sharedBorderDocument(), ['fr-couronne'], '1100-backup')
    ?.territories[0]
  if (copied === undefined) throw new Error('fixture: nothing copied')
  return { ...copied, territory: { ...copied.territory, ...changes } }
}

describe('pasteSheet', () => {
  describe('happy path', () => {
    it('lists the fields that differ, the territory’s value and the copied one', () => {
      const lines = sheetDifferences(
        sharedBorderDocument(),
        franceElsewhere({ rank: 'duchy', colour: '#aa3322', existsFrom: 1000 }),
        'fr-couronne'
      )

      expect(lines?.map((line) => [line.field, line.current, line.copied, line.offered])).toEqual([
        ['rank', 'kingdom', 'duchy', true],
        ['existsFrom', 987, 1000, true],
        ['colour', null, '#aa3322', true],
      ])
    })

    it('pastes the fields chosen, the others, the id and the outline kept', () => {
      const doc = sharedBorderDocument()
      const rings = structuredClone(doc.claims[0]?.rings)
      const copied = franceElsewhere({
        rank: 'duchy',
        colour: '#aa3322',
        name: 'Royaume de France',
      })

      expect(pasteSheet(doc, copied, 'fr-couronne', ['rank', 'colour'])).toBe(true)
      expect(doc.territories[0]).toMatchObject({
        id: 'fr-couronne',
        name: 'Reaume de France',
        rank: 'duchy',
        colour: '#aa3322',
      })
      expect(doc.claims[0]?.rings).toEqual(rings)
    })
  })

  describe('variants', () => {
    it('takes the suzerain by its name in the map', () => {
      const doc = sharedBorderDocument()
      const copied = {
        ...franceElsewhere(),
        territory: { ...franceElsewhere().territory, suzerain: 'x' },
        suzerainName: 'Sacrum Imperium',
      }

      expect(pasteSheet(doc, copied, 'fr-couronne', ['suzerain'])).toBe(true)
      expect(doc.territories[0]?.suzerain).toBe('hre')
    })

    it('shows, and does not offer, a suzerain the map does not hold', () => {
      const copied = {
        ...franceElsewhere(),
        territory: { ...franceElsewhere().territory, suzerain: 'x' },
        suzerainName: 'Nowhere',
      }
      const lines = sheetDifferences(sharedBorderDocument(), copied, 'fr-couronne')

      expect(lines).toEqual([
        { field: 'suzerain', current: null, copied: 'Nowhere', offered: false },
      ])
    })

    it('takes the short name and its pin, or drops them', () => {
      const doc = sharedBorderDocument()

      expect(
        pasteSheet(
          doc,
          franceElsewhere({ shortName: 'France', forceShortName: true }),
          'fr-couronne',
          ['shortName', 'forceShortName']
        )
      ).toBe(true)
      expect(doc.territories[0]).toMatchObject({ shortName: 'France', forceShortName: true })
    })
  })

  // Review QUAL-001, 2026-11-05: a sheet without a short name takes it away; a free name is taken.
  // CARTO-450: the CMS number is what a territory with no Wikidata id is found by — a sheet carries it, or drops it
  describe('the CMS territory', () => {
    it('takes the copied sheet’s territory, and drops it when the copy has none', () => {
      const doc = sharedBorderDocument()
      const tied = franceElsewhere({ cmsId: 42 })
      expect(sheetDifferences(doc, tied, 'fr-couronne')).toContainEqual({
        field: 'cmsId',
        current: null,
        copied: 42,
        offered: true,
      })
      pasteSheet(doc, tied, 'fr-couronne', ['cmsId'])
      expect(doc.territories.find((territory) => territory.id === 'fr-couronne')?.cmsId).toBe(42)
      pasteSheet(doc, franceElsewhere(), 'fr-couronne', ['cmsId'])
      const france = doc.territories.find((territory) => territory.id === 'fr-couronne')
      expect(france !== undefined && 'cmsId' in france).toBe(false)
    })
  })

  describe('what a sheet takes away', () => {
    it('drops the short name and its pin when the copied sheet has neither', () => {
      const doc = sharedBorderDocument()
      const france = doc.territories[0]
      if (france !== undefined) {
        france.shortName = 'France'
        france.forceShortName = true
      }

      expect(
        pasteSheet(doc, franceElsewhere(), 'fr-couronne', ['shortName', 'forceShortName'])
      ).toBe(true)
      expect(doc.territories[0]).not.toHaveProperty('shortName')
      expect(doc.territories[0]).not.toHaveProperty('forceShortName')
    })

    it('takes the English short name alone, then drops it when the copied sheet has none', () => {
      const doc = sharedBorderDocument()
      const sheet = franceElsewhere({ shortName: 'La France', shortNameEn: 'France' })
      const named = franceElsewhere({ nameEn: 'Kingdom of France' })
      expect(pasteSheet(doc, named, 'fr-couronne', ['nameEn'])).toBe(true)
      expect(doc.territories[0]).toHaveProperty('nameEn', 'Kingdom of France')
      expect(pasteSheet(doc, sheet, 'fr-couronne', ['nameEn'])).toBe(true)
      expect(doc.territories[0]).not.toHaveProperty('nameEn')
      expect(pasteSheet(doc, sheet, 'fr-couronne', ['shortNameEn'])).toBe(true)
      expect(doc.territories[0]).toHaveProperty('shortNameEn', 'France')
      expect(doc.territories[0]).not.toHaveProperty('shortName')
      expect(pasteSheet(doc, franceElsewhere(), 'fr-couronne', ['shortNameEn'])).toBe(true)
      expect(doc.territories[0]).not.toHaveProperty('shortNameEn')
    })

    it('takes the style, then drops it when the copied sheet leaves it to the rank', () => {
      const doc = sharedBorderDocument()
      expect(pasteSheet(doc, franceElsewhere({ style: 'wide' }), 'fr-couronne', ['style'])).toBe(
        true
      )
      expect(doc.territories[0]).toHaveProperty('style', 'wide')
      expect(pasteSheet(doc, franceElsewhere(), 'fr-couronne', ['style'])).toBe(true)
      expect(doc.territories[0]).not.toHaveProperty('style')
    })

    it('takes a name no other territory of the map bears', () => {
      const doc = sharedBorderDocument()

      expect(
        pasteSheet(doc, franceElsewhere({ name: 'Royaume de France' }), 'fr-couronne', ['name'])
      ).toBe(true)
      expect(doc.territories[0]?.name).toBe('Royaume de France')
    })
  })

  describe('managed errors', () => {
    it('lists nothing when the sheets are the same', () => {
      expect(sheetDifferences(sharedBorderDocument(), franceElsewhere(), 'fr-couronne')).toEqual([])
    })

    it('answers nothing for a territory the map does not hold', () => {
      expect(sheetDifferences(sharedBorderDocument(), franceElsewhere(), 'nowhere')).toBeNull()
      expect(pasteSheet(sharedBorderDocument(), franceElsewhere(), 'nowhere', ['rank'])).toBe(
        'no-territory'
      )
    })

    it('refuses a name another territory of the map bears, writing nothing', () => {
      const doc = sharedBorderDocument()
      const before = cloneYearDocument(doc)

      expect(
        pasteSheet(doc, franceElsewhere({ name: 'Sacrum Imperium' }), 'fr-couronne', ['name'])
      ).toBe('name-taken')
      expect(doc).toEqual(before)
    })

    it('refuses a suzerain that would close a loop of homage, writing nothing', () => {
      const doc = sharedBorderDocument()
      const empire = doc.territories.find((territory) => territory.id === 'hre')
      if (empire !== undefined) empire.suzerain = 'fr-couronne'
      const before = cloneYearDocument(doc)
      const copied = {
        ...franceElsewhere(),
        territory: { ...franceElsewhere().territory, suzerain: 'x' },
        suzerainName: 'Sacrum Imperium',
      }

      expect(pasteSheet(doc, copied, 'fr-couronne', ['suzerain'])).toBe('homage')
      expect(doc).toEqual(before)
    })

    it('leaves a field not offered as it is, even chosen', () => {
      const doc = sharedBorderDocument()
      const copied = {
        ...franceElsewhere(),
        territory: { ...franceElsewhere().territory, suzerain: 'x' },
        suzerainName: 'Nowhere',
      }

      expect(pasteSheet(doc, copied, 'fr-couronne', ['suzerain'])).toBe(true)
      expect(doc.territories[0]?.suzerain).toBeNull()
    })
  })

  describe('edge cases', () => {
    it('never offers the id, whatever the copy says', () => {
      const lines = sheetDifferences(
        sharedBorderDocument(),
        franceElsewhere({ id: 'elsewhere' }),
        'fr-couronne'
      )

      expect(lines).toEqual([])
      expect(AQUITAINE_IDENTITY.id).not.toBe('fr-couronne')
    })
  })
})
