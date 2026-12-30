import { describe, expect, it } from 'vitest'

import {
  importRows,
  importedTerritories,
  initiallyTicked,
  ofYear,
  rowsMatching,
  tickState,
  toggleTicked,
} from './territoryImport'

import type { ContentTerritory } from '@europe-historical-atlas/core/data/contentFormat'
import type { YearTerritory } from '@europe-historical-atlas/core/data/yearFormat'

const FRANCE: ContentTerritory = {
  id: 1,
  name: 'royaume de France',
  wikidata: 'Q70972',
  kind: 'kingdom',
}
const TOULOUSE: ContentTerritory = {
  id: 2,
  name: 'comté de Toulouse',
  wikidata: 'Q1',
  kind: 'county',
}
const CARCASSONNE: ContentTerritory = {
  id: 3,
  name: 'vicomté de Carcassonne',
  wikidata: null,
  kind: 'viscounty',
}
const GUPTA: ContentTerritory = { id: 4, name: 'Gupta', wikidata: 'Q11774', kind: 'kingdom' }
const HEPHTALITES: ContentTerritory = {
  id: 5,
  name: 'Hephtalites',
  wikidata: null,
  kind: 'tribe',
  names: [{ language: 'en', form: 'White Huns' }],
}
const ABBAYE: ContentTerritory = { id: 6, name: 'abbaye de Cluny', wikidata: null, kind: 'abbey' }
const ALL = [FRANCE, TOULOUSE, CARCASSONNE, GUPTA, HEPHTALITES, ABBAYE]

/** Carcassonne under Toulouse under France, at the map's year. */
const CHAIN = new Map<number, number[]>([
  [2, [1]],
  [3, [2]],
])

/**
 * A territory of the map, as little as the import reads of it.
 * @param id - its id
 * @param name - its name
 * @param tie - its CMS record and Wikidata id
 * @returns the territory
 */
const territory = (id: string, name: string, tie: Partial<YearTerritory> = {}): YearTerritory => ({
  id,
  name,
  rank: null,
  status: null,
  suzerain: null,
  existsFrom: null,
  existsTo: null,
  colour: null,
  wikidata: null,
  ...tie,
})

const names = (rows: readonly { territory: ContentTerritory; depth: number }[]): string[] =>
  rows.map(({ territory: record, depth }) => `${'  '.repeat(depth)}${record.name}`)

describe('territoryImport', () => {
  describe('happy path', () => {
    it('lays the territories out as their chains, each vassal under its suzerain, by name', () => {
      expect(names(importRows(ALL, CHAIN, []))).toEqual([
        'abbaye de Cluny',
        'Gupta',
        'Hephtalites',
        'royaume de France',
        '  comté de Toulouse',
        '    vicomté de Carcassonne',
      ])
    })

    it('makes the ticked ones territories under their suzerain, the suzerain first, with no outline', () => {
      const rows = importRows(ALL, CHAIN, [])
      const ticked = toggleTicked(new Set(), rows, 3)
      const out = importedTerritories(ticked, rows, [])
      expect(
        out.map(({ territory: p }) => [p.name, p.rank, p.wikidata, p.cmsId, p.colour])
      ).toEqual([
        ['royaume de France', 'kingdom', 'Q70972', 1, null],
        ['comté de Toulouse', 'county', 'Q1', 2, null],
        ['vicomté de Carcassonne', 'viscounty', null, 3, null],
      ])
      expect(out.map(({ suzerainName }) => suzerainName)).toEqual([
        null,
        'royaume de France',
        'comté de Toulouse',
      ])
      expect(out.every(({ rings }) => rings.length === 0)).toBe(true)
    })
  })

  describe('variants', () => {
    it('ticks the whole chain above a vassal, and stops at a suzerain the map holds', () => {
      const rows = importRows(ALL, CHAIN, [territory('france', 'Reaume de France', { cmsId: 1 })])
      expect([...toggleTicked(new Set(), rows, 3)].sort()).toEqual([2, 3])
    })

    it('seats a vassal under the territory the map already holds for its suzerain, by that territory’s name', () => {
      const map = [territory('france', 'Reaume de France', { wikidata: 'Q70972' })]
      const rows = importRows(ALL, CHAIN, map)
      const out = importedTerritories(toggleTicked(new Set(), rows, 2), rows, map)
      expect(
        out.map(({ territory: p, suzerainName }) => [p.name, p.suzerain, suzerainName])
      ).toEqual([
        ['comté de Toulouse', 'france', 'Reaume de France'],
        ['vicomté de Carcassonne', expect.any(String), 'comté de Toulouse'],
      ])
    })

    it('keeps only the territories present at the year, in their order', () => {
      expect(ofYear(ALL, new Set([3, 1])).map(({ id }) => id)).toEqual([1, 3])
    })

    it('opens with every territory ticked but the ones the map holds, and reads each box over its whole descent', () => {
      const rows = importRows(ALL, CHAIN, [])
      const all = initiallyTicked(rows)
      expect(all.size).toBe(rows.length)
      const at = (id: number) => rows.findIndex((row) => row.territory.id === id)
      expect(tickState(all, rows, at(1))).toBe('checked')
      const withoutCarcassonne = toggleTicked(all, rows, 3)
      expect([
        tickState(withoutCarcassonne, rows, at(1)),
        tickState(withoutCarcassonne, rows, at(2)),
      ]).toEqual(['mixed', 'mixed'])
      expect(tickState(withoutCarcassonne, rows, at(3))).toBe('unchecked')
      // From mixed, a click ticks the whole descent back
      expect(toggleTicked(withoutCarcassonne, rows, 1)).toEqual(all)
    })

    it('unticks the vassals with their suzerain: none enters without it', () => {
      const rows = importRows(ALL, CHAIN, [])
      const ticked = toggleTicked(new Set(), rows, 3)
      expect([...toggleTicked(ticked, rows, 2)]).toEqual([1])
    })

    it('keeps, for a search, the territories named with their chain above and below', () => {
      const rows = importRows(ALL, CHAIN, [])
      expect(names(rowsMatching(rows, 'toulouse'))).toEqual([
        'royaume de France',
        '  comté de Toulouse',
        '    vicomté de Carcassonne',
      ])
      expect(names(rowsMatching(rows, 'white huns'))).toEqual(['Hephtalites'])
      expect(rowsMatching(rows, '  ')).toHaveLength(6)
    })

    it('gives no rank for a kind that is no territory’s, and the people’s colour for a tribe as for the form', () => {
      const rows = importRows(ALL, new Map(), [])
      const out = importedTerritories(new Set([6, 5]), rows, [])
      expect(out.map(({ territory: p }) => [p.name, p.rank])).toEqual([
        ['abbaye de Cluny', null],
        ['Hephtalites', 'tribe'],
      ])
    })
  })

  describe('managed errors', () => {
    it('marks a territory the map already has, and never makes it twice', () => {
      const map = [territory('gupta', 'Gupta', { cmsId: 4 })]
      const rows = importRows(ALL, new Map(), map)
      expect(rows.find(({ territory: record }) => record.id === 4)?.inMap).toBe('gupta')
      expect(
        importedTerritories(new Set([4, 5]), rows, map).map(({ territory: p }) => p.name)
      ).toEqual(['Hephtalites'])
    })

    it('takes a territory of the same name for the territory, as a paste would refuse a second', () => {
      const map = [territory('toulouse', 'comté de Toulouse')]
      expect(
        importRows(ALL, CHAIN, map).find(({ territory: record }) => record.id === 2)?.inMap
      ).toBe('toulouse')
    })

    it('gives a new territory an id the map does not hold', () => {
      const map = [territory('hephtalites', 'Autre chose')]
      const out = importedTerritories(new Set([5]), importRows(ALL, new Map(), map), map)
      expect(out[0]?.territory.id).not.toBe('hephtalites')
    })
  })

  // L4: N/A — the records come from an export the reader has already checked (`contentFormat`).

  describe('edge cases', () => {
    it('lists at the top, under neither, a territory the sources put under two suzerains, and says so', () => {
      const rows = importRows(ALL, new Map([[3, [1, 2]]]), [])
      const row = rows.find(({ territory: record }) => record.id === 3)
      expect([row?.depth, row?.suzerain, row?.contested]).toEqual([0, null, true])
    })

    it('names both suzerains of a contested territory, its two readings (REPO-765)', () => {
      const rows = importRows(ALL, new Map([[3, [1, 2]]]), [])
      expect(rows.find(({ territory: record }) => record.id === 3)?.readings).toEqual([
        { id: 1, name: 'royaume de France' },
        { id: 2, name: 'comté de Toulouse' },
      ])
      expect(rows.find(({ territory: record }) => record.id === 1)?.readings).toEqual([])
    })

    it('keeps a suzerain the export does not list by its number, with no name that would pass for read', () => {
      const rows = importRows(ALL, new Map([[3, [1, 99]]]), [])
      expect(rows.find(({ territory: record }) => record.id === 3)?.readings).toEqual([
        { id: 1, name: 'royaume de France' },
        { id: 99, name: null },
      ])
    })

    it('lists a loop of links at the top rather than losing it', () => {
      const rows = importRows(
        [FRANCE, TOULOUSE],
        new Map([
          [1, [2]],
          [2, [1]],
        ]),
        []
      )
      expect(rows.map(({ territory: record, depth }) => [record.id, depth])).toEqual([
        [2, 0],
        [1, 1],
      ])
    })

    it('lays a year without links flat — the year 500, 2026-12-16', () => {
      expect(importRows(ALL, new Map(), []).every(({ depth }) => depth === 0)).toBe(true)
    })
  })
})
