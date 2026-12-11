/**
 * The years a map shows, checked as they are typed (CMS-701): a source that is a map says which year it shows (476) or
 * which span (1337 to 1453), apart from the year it was drawn — its edition year. A year before our era is negative,
 * and there is no year zero (1 BC is -1).
 */

import { describeDateRefusalFr } from './historicalDate'

/** The refusal of a year zero as the first year shown, in the words every date of the CMS uses. */
const YEAR_ZERO_FROM = describeDateRefusalFr({ kind: 'year-zero', end: 'from' })

/** The refusal of a year zero as the last year shown. */
const YEAR_ZERO_TO = describeDateRefusalFr({ kind: 'year-zero', end: 'to' })

/** Payload's arguments to a field's validation, the part read here. */
interface DepictedYearsArgs {
  /** The fields beside it in the same save. */
  siblingData?: { depictsFrom?: unknown } | undefined
}

/**
 * The first year a map shows: a whole year, or nothing.
 * @param value - the year typed, or nothing
 * @returns `true`, or what is wrong, in French
 */
export function validateDepictsFrom(value: unknown): true | string {
  if (value === null || value === undefined) return true
  if (!Number.isInteger(value)) return 'L’année représentée est une année entière.'
  return value === 0 ? YEAR_ZERO_FROM : true
}

/**
 * The last year of the span a map shows: a whole year, after a first year, never before it.
 * @param value - the year typed, or nothing
 * @param args - Payload's arguments
 * @param args.siblingData - the fields beside it, the first year among them
 * @returns `true`, or what is wrong, in French
 */
export function validateDepictsTo(
  value: unknown,
  { siblingData }: DepictedYearsArgs
): true | string {
  if (value === null || value === undefined) return true
  if (!Number.isInteger(value)) return 'L’année de fin est une année entière.'
  if (value === 0) return YEAR_ZERO_TO
  const from = siblingData?.depictsFrom
  if (typeof from !== 'number')
    return 'Une période commence par son année de début : écrivez-la d’abord.'
  return (value as number) >= from ? true : 'L’année de fin vient après l’année de début.'
}
