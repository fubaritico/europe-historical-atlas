import { VASSAL_STATE, notASubjectOf } from '@europe-historical-atlas/core/data/wikidataSubject'

import { bestValue, itemsOf, momentFromWikidataTime, readItem } from './wikidataPlace'

import type { WikidataItem } from './wikidataPlace'
import type { NotASubject } from '@europe-historical-atlas/core/data/wikidataSubject'
import type { HistoricalMoment } from '@europe-historical-atlas/core/time/historicalDate'

/** What a Wikidata item says of a territory (CMS-803): enough to tell one kingdom of Poland from another. */
export interface WikidataTerritory {
  /** The item's id — another one than asked when Wikidata merged the two. */
  wikidata: string
  /** Its French label, or `null`: the territory's name field is French. */
  name: string | null
  /** Its label to read: French, else English, else `null`. */
  label: string | null
  /** What it is, in a few words: French, else English — often the only place its years are written. */
  description: string | null
  /** Its inception (P571), or `null`. */
  existsFrom: HistoricalMoment | null
  /** Its dissolution (P576), or `null`. */
  existsTo: HistoricalMoment | null
  /** Whether its two dates were read in its description, the item giving none of its own. */
  datedByDescription: boolean
  /** Whether Wikidata calls it a vassal state — of whom, it does not say. */
  vassalState: boolean
  /** What it is when it is no territory at all, an id entered by mistake — or `null`. */
  notASubject: NotASubject | null
  /** Its Wikipedia articles, as addresses. */
  wikipedia: { fr: string | null; en: string | null }
}

/**
 * A text in French, else in English.
 * @param texts - the texts by language
 * @returns the text, or `null`
 */
function frenchElseEnglish(texts: WikidataItem['labels']): string | null {
  return texts?.fr?.value ?? texts?.en?.value ?? null
}

/**
 * The address of an item's Wikipedia article.
 * @param item - the item
 * @param language - the Wikipedia
 * @returns the address, or `null` when it has no article there
 */
function articleOf(item: WikidataItem, language: 'fr' | 'en'): string | null {
  const title = item.sitelinks?.[`${language}wiki`]?.title
  return title === undefined
    ? null
    : `https://${language}.wikipedia.org/wiki/${encodeURIComponent(title.replaceAll(' ', '_'))}`
}

/** Two years written as a span: « 1300–1320 », « de 1385 à 1569 », « from 1025 to 1138 ». */
const SPAN = /(?<!\d)(\d{3,4})\s*(?:[–—-]|à|to|until)\s*(\d{3,4})(?!\d)/gu

/**
 * A year alone, as one end of a date.
 * @param year - the year
 * @returns the moment
 */
function yearAlone(year: number): HistoricalMoment {
  return { year, month: null, day: null, calendar: null, circa: false, margin: null }
}

/**
 * The span a description writes. Two spans say two things, and one that runs backwards says none: nothing is read then.
 * @param description - the description, or `null`
 * @returns its two ends, or `null`
 */
export function spanInDescription(
  description: string | null
): { from: HistoricalMoment; to: HistoricalMoment } | null {
  const spans = [...(description ?? '').matchAll(SPAN)]
  const [from, to] = [Number(spans[0]?.[1]), Number(spans[0]?.[2])]
  return spans.length === 1 && from < to ? { from: yearAlone(from), to: yearAlone(to) } : null
}

/**
 * When an item's territory existed: its own dates, else the span its description writes.
 * @param item - the item
 * @param description - its description, as read
 * @returns the two ends, and whether they come from the description
 */
function existenceOf(
  item: WikidataItem,
  description: string | null
): Pick<WikidataTerritory, 'existsFrom' | 'existsTo' | 'datedByDescription'> {
  const existsFrom = momentFromWikidataTime(bestValue(item.claims, 'P571'))
  const existsTo = momentFromWikidataTime(bestValue(item.claims, 'P576'))
  const span = existsFrom === null && existsTo === null ? spanInDescription(description) : null
  return span === null
    ? { existsFrom, existsTo, datedByDescription: false }
    : { existsFrom: span.from, existsTo: span.to, datedByDescription: true }
}

/**
 * The territory an item describes. **Its years are read in its description when it gives no date of its own**: the kingdom of
 * Poland of 1300–1320 says them there alone (the dev, 2026-12-25).
 * @param value - the item's JSON
 * @returns the territory
 */
export function readTerritoryEntity(value: unknown): WikidataTerritory {
  const item = readItem(value)
  const kinds = itemsOf(item.claims, 'P31')
  const description = frenchElseEnglish(item.descriptions)
  return {
    wikidata: item.id,
    name: item.labels?.fr?.value ?? null,
    label: frenchElseEnglish(item.labels),
    description,
    ...existenceOf(item, description),
    vassalState: kinds.includes(VASSAL_STATE),
    notASubject: notASubjectOf(kinds),
    wikipedia: { fr: articleOf(item, 'fr'), en: articleOf(item, 'en') },
  }
}
