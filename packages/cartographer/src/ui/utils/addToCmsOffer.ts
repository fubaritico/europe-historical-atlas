import { TERRITORY_RANKS } from '@europe-historical-atlas/core/data/ranks'

import type { TerritoryDraft } from './territoryDraft'
import type { WikidataView } from './wikidataView'
import type { TerritoryToAdd } from '../../persistence/cmsTerritory'
import type { WikidataFacts } from '../../wikidata/wikidataFacts'

/**
 * What the territory's form offers about the CMS (CARTO-498, the flow offline): the page of the record it is tied to,
 * the record ready to be added, or why it cannot be yet. Pure, so the dialogue's binding stays a few lines.
 */
export type AddToCmsOffer =
  /** Tied to a record: its page, to complete it. */
  | { kind: 'linked'; id: number }
  /** Ready: « Ajouter au CMS » creates this. */
  | { kind: 'ready'; territory: TerritoryToAdd }
  /** Not yet, and why — the form says it under the field. */
  | { kind: 'blocked'; reason: AddToCmsBlock }

/** Why a territory cannot be added to the CMS yet. */
export type AddToCmsBlock =
  /** The Wikidata item is still being read. */
  | 'readingWikidata'
  /** Wikidata does not answer for the item typed. */
  | 'wikidataFailed'
  /** What is typed is no Wikidata item: malformed, or unknown to Wikidata. */
  | 'badWikidata'
  /** The item is a person or a page about Wikipedia, not a territory. */
  | 'notATerritory'
  /** No rank chosen: it is the record's kind, required by the CMS. */
  | 'noRank'
  /** Neither Wikidata nor the form gives a French name: the CMS's « Nom » is required. */
  | 'noFrenchName'
  /** Neither Wikidata nor the author gives an English name: required in the CMS too (CMS-495). */
  | 'noEnglishName'
  /** A year of the form is not a whole year. */
  | 'badYear'

/** The ranks, for the draft's rank to be checked among them. */
const RANKS: ReadonlySet<string> = new Set(TERRITORY_RANKS)

/**
 * A year of the form, else Wikidata's when the field is empty.
 * @param typed - the field, as typed
 * @param wikidata - Wikidata's year, or `null`
 * @returns the year, `null` for none, or `undefined` when the field holds something that is not a whole year
 */
function yearOf(typed: string, wikidata: number | null): number | null | undefined {
  if (typed.trim() === '') return wikidata
  const year = Number(typed.trim())
  return Number.isInteger(year) && year !== 0 ? year : undefined
}

/** What the offer reads of the form. */
type OfferDraft = Pick<
  TerritoryDraft,
  'name' | 'nameEn' | 'cmsId' | 'rank' | 'existsFrom' | 'existsTo' | 'wikidata'
>

/**
 * What Wikidata says of the territory, or why it cannot be read yet. **No item typed is no obstacle** (CARTO-794, the dev,
 * 2026-12-23): the record is created without one, and its number in the CMS is its identifier.
 * @param typed - the form's Wikidata field
 * @param view - what Wikidata says about it
 * @returns the facts, `null` for a territory with no item, or the reason to wait
 */
function factsOf(typed: string, view: WikidataView): WikidataFacts | null | AddToCmsBlock {
  switch (view.kind) {
    case 'found':
      return view.facts.notASubject === null ? view.facts : 'notATerritory'
    case 'none':
      return typed.trim() === '' ? null : 'badWikidata'
    case 'unknown':
      return 'badWikidata'
    case 'reading':
      return 'readingWikidata'
    case 'failed':
      return 'wikidataFailed'
  }
}

/**
 * The names and the kind of the record, or why they are missing: the French name is Wikidata's, else the form's; the
 * English one the form's, else Wikidata's (CARTO-843). Typed in the territory's form, it is saved on the map too; typed in
 * the synchronisation dialogue, it goes to the CMS alone, and the map takes it when the author picks the CMS's side.
 * @param draft - the form's two names and its rank
 * @param facts - what Wikidata says, or `null` for a territory with no item
 * @returns the names and the kind, or the reason the territory cannot go to the CMS yet
 */
function namesOf(
  draft: Pick<TerritoryDraft, 'name' | 'nameEn' | 'rank'>,
  facts: WikidataFacts | null
): Pick<TerritoryToAdd, 'name' | 'nameEn' | 'kind'> | AddToCmsBlock {
  if (draft.rank === null || !RANKS.has(draft.rank)) return 'noRank'
  const french = facts?.labels.fr ?? draft.name.trim()
  if (french === '') return 'noFrenchName'
  const typed = draft.nameEn.trim()
  const english = typed === '' ? (facts?.labels.en ?? '') : typed
  if (english === '') return 'noEnglishName'
  return { name: french, nameEn: english, kind: draft.rank }
}

/**
 * Whether the author has to type the English name the CMS requires: the territory is tied to no record, it has none on
 * the map, and it has no Wikidata item, or one with no English name.
 * @param draft - the form's values
 * @param view - what Wikidata says about the item typed
 * @returns whether the synchronisation dialogue asks for it — the territory's form always shows the field
 */
export function asksEnglishName(
  draft: Pick<TerritoryDraft, 'cmsId' | 'nameEn' | 'wikidata'>,
  view: WikidataView
): boolean {
  if (draft.cmsId !== null || draft.nameEn.trim() !== '') return false
  const facts = factsOf(draft.wikidata, view)
  return typeof facts !== 'string' && (facts?.labels.en ?? null) === null
}

/**
 * The years of the record — the form's, else Wikidata's.
 * @param draft - the form's years, as typed
 * @param facts - what Wikidata says, or `null` for a territory with no item
 * @returns the two years, or the reason when one is not a whole year
 */
function yearsOf(
  draft: Pick<TerritoryDraft, 'existsFrom' | 'existsTo'>,
  facts: WikidataFacts | null
): Pick<TerritoryToAdd, 'existsFrom' | 'existsTo'> | AddToCmsBlock {
  const existsFrom = yearOf(draft.existsFrom, facts?.inception ?? null)
  const existsTo = yearOf(draft.existsTo, facts?.dissolved ?? null)
  return existsFrom === undefined || existsTo === undefined ? 'badYear' : { existsFrom, existsTo }
}

/**
 * What the form offers about the CMS.
 * @param draft - the form's values
 * @param view - what Wikidata says about the item typed
 * @returns the offer
 */
export function addToCmsOffer(draft: OfferDraft, view: WikidataView): AddToCmsOffer {
  const linked = draft.cmsId === null ? NaN : Number(draft.cmsId)
  if (Number.isInteger(linked)) return { kind: 'linked', id: linked }
  const facts = factsOf(draft.wikidata, view)
  if (typeof facts === 'string') return { kind: 'blocked', reason: facts }
  const names = namesOf(draft, facts)
  if (typeof names === 'string') return { kind: 'blocked', reason: names }
  const years = yearsOf(draft, facts)
  if (typeof years === 'string') return { kind: 'blocked', reason: years }
  return { kind: 'ready', territory: { ...names, wikidata: facts?.id ?? null, ...years } }
}
