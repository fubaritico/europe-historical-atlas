import { formatHistoricalDate } from '@europe-historical-atlas/core/time/formatHistoricalDate'

import type { HistoricalMoment } from '@europe-historical-atlas/core/time/historicalDate'

/**
 * One end of a date, as read in French: « 4 mars 1386 », « vers 1050 (± 50 ans) », « 44 av. J.-C. ». A form being typed may
 * hold a month 13, or a day with no month: the date is then read without them, for core's format refuses it.
 * @param moment - the moment
 * @returns the text
 */
export function momentText(moment: HistoricalMoment): string {
  const { margin } = moment
  const month =
    moment.month !== null && moment.month >= 1 && moment.month <= 12 ? moment.month : null
  const day = month === null ? null : moment.day
  const text = formatHistoricalDate({ kind: 'instant', at: { ...moment, month, day } }, 'fr')
  return margin === null ? text : `${text} (± ${String(margin)} ans)`
}
