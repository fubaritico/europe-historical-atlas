import type { CenturyEntry } from '../centuryEntry'

/**
 * The nearest century with a map before or after one — what an arrow goes to, skipping the centuries « à venir ».
 * @param entries - the selector's list
 * @param century - the century shown
 * @param step - `-1` for the previous, `1` for the next
 * @returns that century's line, or `null` when none on that side has a map
 */
export function adjacentEntry(
  entries: readonly CenturyEntry[],
  century: number,
  step: -1 | 1
): CenturyEntry | null {
  const at = entries.findIndex((entry) => entry.century === century)
  if (at === -1) return null
  for (let index = at + step; index >= 0 && index < entries.length; index += step) {
    const entry = entries[index]
    if (entry !== undefined && entry.year !== null) return entry
  }
  return null
}
