import type { CenturyEntry } from '../centuryEntry'
import type { CenturyLine } from '../centuryLine'
import type { CenturySelectorMessageKey } from '../i18n'
import type { Translate } from '@europe-historical-atlas/core/i18n/catalogue'

/**
 * The list's lines, worded: each century's name, long and short, what a screen reader hears of it, and its map's year.
 * @param entries - the selector's list
 * @param t - the selector's messages, in the page's language
 * @returns one line per entry, in its order
 */
export function centuryLines(
  entries: readonly CenturyEntry[],
  t: Translate<CenturySelectorMessageKey>
): CenturyLine[] {
  return entries.map((entry) => {
    const name = t('century', { century: entry.century })
    return {
      century: entry.century,
      name,
      shortName: t('centuryShort', { century: entry.century }),
      label:
        entry.year === null
          ? t('unavailable', { century: name })
          : t('withMap', { century: name, year: String(entry.year) }),
      year: entry.year,
    }
  })
}
