import { ANSWERS_TO } from '@europe-historical-atlas/core/data/contentFormat'

import { isMomentRefusal, toHistoricalMoment } from './dateReading'
import { LINK_NATURES } from './linkNature'
import { relationId } from './relationId'

import type { EventDateFields } from './historicalDate'
import type { LinkNature } from './linkNature'
import type { AnswersTo } from '@europe-historical-atlas/core/data/contentFormat'
import type {
  AuthorityElement,
  AuthorityElementPerson,
} from '@europe-historical-atlas/core/data/territoryChain'
import type { HistoricalMoment } from '@europe-historical-atlas/core/time/historicalDate'

/** Whom an “under the authority of” element says the territory answers to (CMS-775) — the export format's one list. */
export const ELEMENT_ANSWERS = ANSWERS_TO

/** One of {@link ELEMENT_ANSWERS}. */
export type ElementAnswer = AnswersTo

/** An “under the authority of” element as the CMS stores it — its relations bare or populated. */
export interface StoredElement {
  /** Its id. */
  readonly id: number | string
  /** The territory it is of. */
  readonly territory?: unknown
  /** `suzerain`, `sovereign` or `unknown`. */
  readonly answersTo?: unknown
  /** The suzerain territory, when it names one. */
  readonly suzerain?: unknown
  /** `effective` or `homage`. */
  readonly nature?: unknown
  /** Its date group: the start, the end when a source gives it. */
  readonly date?: EventDateFields | null
  /** The persons holding the territory over it, as a bonus. */
  readonly persons?: readonly { readonly person?: unknown }[] | null
  /** Whether a map proposed it, no source giving it yet (CARTO-794). */
  readonly proposed?: boolean | null
  /** The colour the territory wears over it, or nothing (CMS-832). */
  readonly colour?: string | null
}

/**
 * Whether a stored value is one of the natures.
 * @param value - the stored value
 * @returns `true` for `effective` or `homage`
 */
function isNature(value: unknown): value is LinkNature {
  return (LINK_NATURES as readonly unknown[]).includes(value)
}

/**
 * A stored “under the authority of” element as `core`'s chain reads it (`territoryChain`).
 *
 * An element that cannot say what it is — its territory gone, its start unreadable, its nature or its answer neither, a
 * suzerain named and gone — is left out: the chain then says « we do not know »
 * there, never a sovereign, so nothing broken reads as certain. The form and `cms:batch` refuse such an element before it
 * is saved; only a relation broken afterwards reaches here.
 * @param element - the element as stored
 * @returns the element for the chain, or `null` when it is left out
 */
export function authorityElementOf(element: StoredElement): AuthorityElement | null {
  const territory = relationId(element.territory)
  const dates = datesOf(element.date)
  if (typeof territory !== 'number' || !isNature(element.nature) || dates === null) return null
  const id = typeof element.id === 'number' ? element.id : Number(element.id)
  const base = {
    id,
    territory,
    nature: element.nature,
    ...dates,
    persons: personsOf(element.persons),
    ...(element.proposed === true ? { proposed: true } : {}),
    ...colourOf(element.colour),
  }
  if (element.answersTo === 'sovereign' || element.answersTo === 'unknown')
    return { ...base, answersTo: element.answersTo }
  if (element.answersTo !== 'suzerain') return null
  const suzerain = relationId(element.suzerain)
  return typeof suzerain === 'number' ? { ...base, answersTo: 'suzerain', suzerain } : null
}

/**
 * A stored colour, as `core` reads it: a colour emptied by a file of `cms:batch` may be stored as an empty text.
 * @param colour - the stored colour
 * @returns the field, absent when there is none
 */
export function colourOf(colour: string | null | undefined): { colour?: string } {
  return typeof colour === 'string' && colour !== '' ? { colour } : {}
}

/**
 * An element's start and end, read.
 * @param date - its date group
 * @returns them, or `null` when the start is missing or either is unreadable
 */
function datesOf(
  date: EventDateFields | null | undefined
): { start: HistoricalMoment; end: HistoricalMoment | null } | null {
  const start = toHistoricalMoment(date?.start)
  if (start === null || isMomentRefusal(start)) return null
  const end = toHistoricalMoment(date?.end)
  if (end !== null && isMomentRefusal(end)) return null
  return { start, end }
}

/**
 * The persons of an element, those whose record is gone left out.
 * @param persons - its list
 * @returns the persons for the chain
 */
function personsOf(persons: StoredElement['persons']): AuthorityElementPerson[] {
  return (persons ?? [])
    .map(({ person }) => relationId(person))
    .filter((id): id is number => typeof id === 'number')
    .map((person) => ({ person, from: null }))
}
