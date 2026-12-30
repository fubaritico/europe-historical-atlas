import { describe, expect, it } from 'vitest'

import { verdictText } from './verdictText'

import type { CityVerdict } from '../../../../canvas/cityVerdict'

const MAINZ = { name: 'Mainz', wikidata: 'Q1', territory: 9118, via: null }
const CHAIN = [
  {
    territories: [{ name: 'Ruthard — Mayence', wikidata: 'Q1', territory: 9030, via: null }],
    end: 'unknown' as const,
  },
]

/**
 * A verdict.
 * @param fields - what differs from a city judged by its holder alone, at the right place
 * @returns the verdict
 */
function verdict(fields: Partial<CityVerdict>): CityVerdict {
  return {
    onMap: { id: 'mainz', ...MAINZ },
    bySources: MAINZ,
    kind: 'agrees',
    chain: null,
    expected: null,
    expectedOnMap: null,
    disputedWith: null,
    ...fields,
  }
}

describe('verdictText', () => {
  describe('happy path', () => {
    it('names the sources’ holder for a city judged by its holder alone', () => {
      expect(
        verdictText(verdict({ kind: 'misplaced', bySources: { name: 'Hongrie', wikidata: 'Q2' } }))
      ).toEqual({
        key: 'misplaced',
        territory: 'Hongrie',
      })
    })
  })

  describe('variants', () => {
    // The dev, 2026-11-16: « … doit dépendre de Henri IV — Saint-Empire (Holy Roman Empire), 1100. Pas … »
    it('names the territory checked with the map’s name for it, for a chain not followed on the map', () => {
      expect(
        verdictText(
          verdict({
            kind: 'misplaced',
            chain: CHAIN,
            expected: 'Saint-Empire romain germanique',
            expectedOnMap: 'Holy Roman Empire',
          })
        )
      ).toEqual({
        key: 'misplacedLevel',
        territory: 'Saint-Empire romain germanique (Holy Roman Empire)',
      })
    })

    it('names the territory under the city for a city judged by its chain', () => {
      expect(verdictText(verdict({ kind: 'misplaced', chain: CHAIN }))).toEqual({
        key: 'misplacedChain',
        territory: 'Mainz',
      })
      expect(verdictText(verdict({ kind: 'incomplete', chain: CHAIN }))).toEqual({
        key: 'incomplete',
        territory: 'Mainz',
      })
      expect(verdictText(verdict({ kind: 'cannotCompare', chain: CHAIN }))).toEqual({
        key: 'cannotCompareMap',
        territory: 'Mainz',
      })
    })

    // CARTO-511: said with the territory of its chain (the detail's `onMap`) and the one drawn over it.
    it('names the territory drawn over a city in a disputed zone, by its chain or by its holder alone', () => {
      const over = { id: 'papal', name: 'Papal States', wikidata: 'Q170174' }
      for (const chain of [CHAIN, null])
        expect(verdictText(verdict({ kind: 'disputed', chain, disputedWith: over }))).toEqual({
          key: 'disputed',
          territory: 'Papal States',
        })
    })
  })

  describe('managed errors', () => {
    it('says nothing while nobody has entered the holder', () => {
      expect(verdictText(verdict({ kind: 'notEntered', bySources: null }))).toBeNull()
    })
  })

  describe('unmanaged errors', () => {
    it('says « no territory on the map » for a city judged by its chain over unclaimed ground', () => {
      expect(verdictText(verdict({ kind: 'misplaced', chain: CHAIN, onMap: null }))).toEqual({
        key: 'unclaimed',
        territory: '',
      })
    })
  })

  // L5: N/A — one branch per verdict, each above.
})
