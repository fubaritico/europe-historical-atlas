import { momentText } from './momentText'

import type { WikidataTerritory } from '../../../wikidata/wikidataTerritory'
import type { HistoricalMoment } from '@europe-historical-atlas/core/time/historicalDate'

/** What the form holds of one end of the territory's existence. */
export interface HeldMoment {
  /** The year, or nothing. */
  year: unknown
  /** The month, or nothing. */
  month: unknown
  /** The day, or nothing. */
  day: unknown
  /** Whether « vers » is ticked. */
  circa: unknown
  /** The margin of an estimated year, or nothing. */
  margin: unknown
}

/** What the form holds, compared with Wikidata. */
export interface HeldTerritory {
  /** The French name. */
  name: unknown
  /** Its beginning. */
  existsFrom: HeldMoment
  /** Its end. */
  existsTo: HeldMoment
}

/** A value Wikidata gives for a field: a click takes it, nothing else does. */
export type Proposal = {
  /** What it is, for the reader. */
  label: string
  /** The value, as read. */
  shown: string
  /** What the form holds in its place, as read, or `null` for nothing. */
  held: string | null
  /** Whether the form holds that very value already. */
  agrees: boolean
} & (
  { field: 'name'; value: string } | { field: 'existsFrom' | 'existsTo'; value: HistoricalMoment }
)

/** The two ends, as the form names them. */
const ENDS = [
  ['existsFrom', 'Existe depuis'],
  ['existsTo', 'Existe jusqu’à'],
] as const

/**
 * Whether a field holds nothing.
 * @param value - what it holds
 * @returns `true` for nothing, an empty text included
 */
export function isBlank(value: unknown): boolean {
  return value === null || value === undefined || value === ''
}

/**
 * Whether two parts of a date are the same, nothing being the same as nothing.
 * @param held - the form's
 * @param given - Wikidata's
 * @returns whether they are the same
 */
function samePart(held: unknown, given: number | null): boolean {
  return isBlank(held) ? given === null : Number(held) === given
}

/**
 * Whether the form holds that very date, « vers » and its margin included — the calendar aside, which has a default.
 * @param held - the form's
 * @param given - Wikidata's
 * @returns whether they are the same
 */
function sameMoment(held: HeldMoment, given: HistoricalMoment): boolean {
  return (
    samePart(held.year, given.year) &&
    samePart(held.month, given.month) &&
    samePart(held.day, given.day) &&
    samePart(held.margin, given.margin) &&
    (held.circa === true) === given.circa
  )
}

const partOf = (value: unknown): number | null => (isBlank(value) ? null : Number(value))

/**
 * What the form holds of one end of the existence, as read.
 * @param held - its year, month, day, « vers » and margin
 * @returns the text, or `null` with no year
 */
function heldText(held: HeldMoment): string | null {
  if (isBlank(held.year)) return null
  return momentText({
    year: Number(held.year),
    month: partOf(held.month),
    day: partOf(held.day),
    calendar: null,
    circa: held.circa === true,
    margin: partOf(held.margin),
  })
}

/**
 * What Wikidata gives for the name and the two dates, beside what the form holds — one line each, as the Cartographer's
 * form of a territory shows them, the ones that agree included. The name is compared to the letter: « Royaume » or
 * « royaume » is the contributor's to choose.
 * @param held - what the form holds
 * @param item - what Wikidata says
 * @returns one proposal a field Wikidata gives
 */
export function proposalsOf(held: HeldTerritory, item: WikidataTerritory): Proposal[] {
  const proposals: Proposal[] = []
  const name = typeof held.name === 'string' ? held.name.trim() : ''
  if (item.name !== null)
    proposals.push({
      field: 'name',
      label: 'Nom',
      value: item.name,
      shown: item.name,
      held: name === '' ? null : name,
      agrees: item.name === name,
    })
  for (const [field, label] of ENDS) {
    const value = item[field]
    if (value === null) continue
    proposals.push({
      field,
      label,
      value,
      shown: momentText(value),
      held: heldText(held[field]),
      agrees: sameMoment(held[field], value),
    })
  }
  return proposals
}
