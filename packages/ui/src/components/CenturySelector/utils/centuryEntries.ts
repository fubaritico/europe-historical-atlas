import { centuryOfYear } from '@europe-historical-atlas/core/time/century'

import type { CenturyEntry } from '../centuryEntry'

/**
 * The selector's list: one line per century of the range, in order, each with the year of its map or `null`.
 *
 * Two faults are said, and neither stops the list (`rules/error-handling.md`, no refusal is silent):
 * - **a map outside the range** is left out of the list — `console.error`, since the reader can then never reach it;
 * - **two maps in one century** keep the later year — `console.error`, since the selector has one line a century and
 *   which map stands for it is not decided.
 * @param years - the years that have a map, as the store holds them
 * @param range - the first and the last century listed
 * @param range.first - the first century listed
 * @param range.last - the last century listed
 * @returns the lines, the first century first
 */
export function centuryEntries(
  years: readonly number[],
  range: { readonly first: number; readonly last: number }
): CenturyEntry[] {
  const yearOf = new Map<number, number>()
  for (const year of years) {
    const century = centuryOfYear(year)
    if (century < range.first || century > range.last) {
      console.error(
        `[atlas] the map of ${String(year)} is outside the centuries listed: unreachable`
      )
      continue
    }
    const other = yearOf.get(century)
    if (other !== undefined) {
      console.error(
        `[atlas] the maps of ${String(other)} and ${String(year)} share a century: the later is listed`
      )
    }
    yearOf.set(century, Math.max(other ?? year, year))
  }
  const entries: CenturyEntry[] = []
  for (let century = range.first; century <= range.last; century += 1) {
    entries.push({ century, year: yearOf.get(century) ?? null })
  }
  return entries
}
