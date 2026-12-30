import { describe, expect, it } from 'vitest'

import { sharedBorderDocument } from '@europe-historical-atlas/core/editor/documentFixtures'

import { territoryRows } from './territoryRows'

const COLOURS = new Map([
  ['fr-couronne', '#aa0000'],
  ['hre', '#00aa00'],
])

describe('territoryRows', () => {
  describe('happy path', () => {
    // s16 — the list is the stack, the front first; s01 — "its colour swatch, its name, and its rank".
    it('lists every territory front first, with its colour and rank', () => {
      const rows = territoryRows(sharedBorderDocument(), COLOURS)
      expect(rows.map((row) => row.id)).toEqual(['hre', 'fr-couronne'])
      expect(rows[1]).toMatchObject({ rank: 'kingdom', colour: '#aa0000', depth: 0 })
    })

    // s16 — the dev's layer model: a suzerain's vassals beneath it, indented, front first.
    it('lists each suzerain followed by its vassals, one level deeper, front first', () => {
      const document = sharedBorderDocument()
      const [france, empire] = document.territories
      if (france === undefined || empire === undefined) throw new Error('fixture changed')
      document.territories = [
        france,
        { ...france, id: 'normandy', name: 'Normandie', suzerain: 'fr-couronne' },
        { ...france, id: 'aquitaine', name: 'Aquitaine', suzerain: 'fr-couronne' },
        empire,
      ]
      const rows = territoryRows(document, COLOURS)
      expect(rows.map((row) => [row.id, row.depth])).toEqual([
        ['hre', 0],
        ['fr-couronne', 0],
        ['aquitaine', 1],
        ['normandy', 1],
      ])
    })
  })

  describe('variants', () => {
    // s02 — "Kingdom of France · kingdom · 987–".
    it('writes "987–" for a start with no end, and "962–1806" for both', () => {
      const document = sharedBorderDocument()
      const empire = document.territories[1]
      if (empire) empire.existsTo = 1806
      const rows = territoryRows(document, COLOURS)
      expect(rows.map((row) => row.dates)).toEqual(['962–1806', '987–'])
    })

    it('marks a territory with ground, and one without', () => {
      const document = sharedBorderDocument()
      document.claims = document.claims.filter((claim) => claim.territory === 'hre')
      const rows = territoryRows(document, COLOURS)
      expect(rows.map((row) => [row.id, row.hasGround])).toEqual([
        ['hre', true],
        ['fr-couronne', false],
      ])
    })

    // The dev, 2026-10-15: a suzerain made of its vassals has territory.
    it('gives territory to a suzerain whose only ground is its vassal’s', () => {
      const document = sharedBorderDocument()
      const france = document.territories.find((territory) => territory.id === 'fr-couronne')
      if (france) france.suzerain = 'hre'
      document.claims = document.claims.filter((claim) => claim.territory === 'fr-couronne')
      const rows = territoryRows(document, COLOURS)
      expect(rows.find((row) => row.id === 'hre')?.hasGround).toBe(true)
    })
  })

  describe('managed errors', () => {
    // s02 — territory-less is the normal starting state: a claim with no ring is no territory either.
    it('counts a claim with no ring as no territory', () => {
      const document = sharedBorderDocument()
      const claim = document.claims[0]
      if (claim) claim.rings = []
      expect(
        territoryRows(document, COLOURS).find((row) => row.id === 'fr-couronne')?.hasGround
      ).toBe(false)
    })
  })

  describe('unmanaged errors', () => {
    it('leaves the dates and the rank empty when nothing is known', () => {
      const document = sharedBorderDocument()
      for (const territory of document.territories) {
        territory.rank = null
        territory.existsFrom = null
        territory.existsTo = null
      }
      expect(territoryRows(document, COLOURS).map((row) => [row.rank, row.dates])).toEqual([
        ['', ''],
        ['', ''],
      ])
    })
  })

  describe('edge cases', () => {
    it('writes "–1806" for an end with no start', () => {
      const document = sharedBorderDocument()
      const empire = document.territories[1]
      if (empire) {
        empire.existsFrom = null
        empire.existsTo = 1806
      }
      expect(territoryRows(document, COLOURS).find((row) => row.id === 'hre')?.dates).toBe('–1806')
    })

    // QUAL-001: a territory the colour source has no colour for gets null, never an empty string.
    it('gives a null colour to a territory the colour map lacks', () => {
      expect(territoryRows(sharedBorderDocument(), new Map())[0]?.colour).toBeNull()
    })

    // A loop of homage: listed, at the top level, last — documentFaults says so.
    it('lists the territories of a loop of homage last, at the top level', () => {
      const document = sharedBorderDocument()
      document.territories = document.territories.map((territory) => ({
        ...territory,
        suzerain: territory.id === 'hre' ? 'fr-couronne' : 'hre',
      }))
      expect(territoryRows(document, COLOURS).map((row) => [row.id, row.depth])).toEqual([
        ['fr-couronne', 0],
        ['hre', 1],
      ])
    })

    it('lists nothing for a year with no territory', () => {
      const document = sharedBorderDocument()
      document.territories = []
      expect(territoryRows(document, COLOURS)).toEqual([])
    })
  })
})
