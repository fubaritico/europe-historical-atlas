import { isMomentRefusal, toHistoricalMoment } from './dateReading'
import { LINK_NATURES } from './linkNature'
import { relationId } from './relationId'

import type { EventDateFields } from './historicalDate'
import type { LinkNature } from './linkNature'
import type {
  DependencyPeriod,
  PeriodPerson,
} from '@europe-historical-atlas/core/data/territoryChain'
import type { HistoricalMoment } from '@europe-historical-atlas/core/time/historicalDate'

/** Whom a dependency period says the territory answers to (CMS-775). */
export const PERIOD_ANSWERS = ['suzerain', 'sovereign', 'unknown'] as const

/** One of {@link PERIOD_ANSWERS}. */
export type PeriodAnswer = (typeof PERIOD_ANSWERS)[number]

/** A dependency period as the CMS stores it — its relations bare or populated. */
export interface StoredPeriod {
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
 * A stored dependency period as `core`'s chain reads it (`territoryChain`).
 *
 * A period that cannot say what it is — its territory gone, its start unreadable, its nature or its answer neither, a
 * suzerain named and gone — is left out, as a link was (`hierarchyLinkOf`): the chain then says « we do not know »
 * there, never a sovereign, so nothing broken reads as certain. The form and `cms:batch` refuse such a period before it
 * is saved; only a relation broken afterwards reaches here.
 * @param period - the period as stored
 * @returns the period for the chain, or `null` when it is left out
 */
export function dependencyPeriodOf(period: StoredPeriod): DependencyPeriod | null {
  const territory = relationId(period.territory)
  const dates = datesOf(period.date)
  if (typeof territory !== 'number' || !isNature(period.nature) || dates === null) return null
  const id = typeof period.id === 'number' ? period.id : Number(period.id)
  const base = {
    id,
    territory,
    nature: period.nature,
    ...dates,
    persons: personsOf(period.persons),
  }
  if (period.answersTo === 'sovereign' || period.answersTo === 'unknown')
    return { ...base, answersTo: period.answersTo }
  if (period.answersTo !== 'suzerain') return null
  const suzerain = relationId(period.suzerain)
  return typeof suzerain === 'number' ? { ...base, answersTo: 'suzerain', suzerain } : null
}

/**
 * A period's start and end, read.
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
 * The persons of a period, those whose record is gone left out.
 * @param persons - its list
 * @returns the persons for the chain
 */
function personsOf(persons: StoredPeriod['persons']): PeriodPerson[] {
  return (persons ?? [])
    .map(({ person }) => relationId(person))
    .filter((id): id is number => typeof id === 'number')
    .map((person) => ({ person, from: null }))
}
