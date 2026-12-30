import { describe, expect, it } from 'vitest'

import { addToCmsOffer, asksEnglishName } from './addToCmsOffer'

import type { WikidataView } from './wikidataView'
import type { WikidataFacts } from '../../wikidata/wikidataFacts'

/** The County of Tripoli, as Wikidata gives it. */
const TRIPOLI: WikidataFacts = {
  id: 'Q272033',
  labels: { en: 'County of Tripoli', fr: 'comté de Tripoli' },
  inception: 1102,
  dissolved: 1289,
  belongsTo: [],
  imperialState: false,
  vassalState: false,
  predecessors: [],
  successors: [],
  wikipedia: { en: null, fr: null },
  notASubject: null,
}

/**
 * Wikidata's view, Tripoli found with some facts changed.
 * @param facts - what to change
 * @returns the view
 */
function found(facts: Partial<WikidataFacts> = {}): WikidataView {
  return { kind: 'found', facts: { ...TRIPOLI, ...facts }, warning: null, suggestions: [] }
}

/** The form: a county with its Wikidata item, no years typed, no territory. */
const DRAFT = {
  name: 'Tripoli',
  nameEn: '',
  territory: null,
  rank: 'county',
  existsFrom: '',
  existsTo: '',
  wikidata: 'Q272033',
}

/** The same form with no Wikidata item. */
const NO_ITEM = { ...DRAFT, wikidata: '' }

/** What Wikidata says when no item is typed, or a malformed one. */
const NOTHING_READ: WikidataView = { kind: 'none' }

describe('addToCmsOffer', () => {
  describe('happy path', () => {
    it('offers Tripoli with Wikidata’s names and years', () => {
      expect(addToCmsOffer(DRAFT, found())).toEqual({
        kind: 'ready',
        territory: {
          name: 'comté de Tripoli',
          nameEn: 'County of Tripoli',
          kind: 'county',
          wikidata: 'Q272033',
          existsFrom: 1102,
          existsTo: 1289,
        },
      })
    })
  })

  describe('variants', () => {
    it('offers the page of a polity already tied', () => {
      expect(addToCmsOffer({ ...DRAFT, territory: '42' }, found())).toEqual({
        kind: 'linked',
        id: 42,
      })
    })

    it('takes the years the author typed over Wikidata’s', () => {
      const offer = addToCmsOffer({ ...DRAFT, existsFrom: '1109' }, found())
      expect(
        offer.kind === 'ready' && [offer.territory.existsFrom, offer.territory.existsTo]
      ).toEqual([1109, 1289])
    })

    // CARTO-794: a territory needs no Wikidata item, the CMS's number is its identifier
    it('offers a polity with no item, under the names typed', () => {
      expect(addToCmsOffer({ ...NO_ITEM, nameEn: ' County of Tripoli ' }, NOTHING_READ)).toEqual({
        kind: 'ready',
        territory: {
          name: 'Tripoli',
          nameEn: 'County of Tripoli',
          kind: 'county',
          wikidata: null,
          existsFrom: null,
          existsTo: null,
        },
      })
    })

    // CARTO-843: the form's English name is the map's: both sides then hold the same
    it('takes the English name typed over Wikidata’s, and the French one of Wikidata', () => {
      const offer = addToCmsOffer({ ...DRAFT, nameEn: 'Typed' }, found())
      expect(offer.kind === 'ready' && [offer.territory.name, offer.territory.nameEn]).toEqual([
        'comté de Tripoli',
        'Typed',
      ])
    })
  })

  describe('managed errors', () => {
    it.each([
      [DRAFT, { kind: 'reading', id: 'Q272033' }, 'readingWikidata'],
      [DRAFT, { kind: 'failed', id: 'Q272033' }, 'wikidataFailed'],
      [DRAFT, { kind: 'unknown', id: 'Q272033' }, 'badWikidata'],
      [{ ...DRAFT, wikidata: 'Tripoli' }, NOTHING_READ, 'badWikidata'],
      [DRAFT, found({ notASubject: 'person' }), 'notAPolity'],
      [{ ...DRAFT, rank: null }, found(), 'noRank'],
      [{ ...NO_ITEM, name: ' ' }, NOTHING_READ, 'noFrenchName'],
      [NO_ITEM, NOTHING_READ, 'noEnglishName'],
      [DRAFT, found({ labels: { en: null, fr: 'comté de Tripoli' } }), 'noEnglishName'],
      [{ ...DRAFT, existsTo: 'vers 1289' }, found(), 'badYear'],
    ] as const)('says why not yet: %#', (draft, view, reason) => {
      expect(addToCmsOffer(draft, view)).toEqual({ kind: 'blocked', reason })
    })
  })

  // L4: N/A — pure, over values the form and Wikidata's reader already shaped

  describe('edge cases', () => {
    it('refuses a rank that is not a polity’s', () => {
      expect(addToCmsOffer({ ...DRAFT, rank: 'abbey' }, found())).toEqual({
        kind: 'blocked',
        reason: 'noRank',
      })
    })

    it('keeps no years when neither the form nor Wikidata gives any', () => {
      const offer = addToCmsOffer(DRAFT, found({ inception: null, dissolved: null }))
      expect(
        offer.kind === 'ready' && [offer.territory.existsFrom, offer.territory.existsTo]
      ).toEqual([null, null])
    })
  })
})

describe('asksEnglishName', () => {
  it.each([
    ['a territory with no item', NO_ITEM, NOTHING_READ, true],
    ['an item with no English name', DRAFT, found({ labels: { en: null, fr: 'x' } }), true],
    ['an item with one', DRAFT, found(), false],
    ['an item still being read', DRAFT, { kind: 'reading', id: 'Q272033' }, false],
    ['a territory named in English on the map', { ...NO_ITEM, nameEn: 'x' }, NOTHING_READ, false],
    ['a territory already tied', { ...NO_ITEM, territory: '42' }, NOTHING_READ, false],
  ] as const)('%s', (_case, draft, view, asked) => {
    expect(asksEnglishName(draft, view)).toBe(asked)
  })
})
