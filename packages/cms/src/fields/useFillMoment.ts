import { useForm } from '@payloadcms/ui'

import type { HistoricalMoment } from '@europe-historical-atlas/core/time/historicalDate'

/** The form's fields of one end of a date, in the order they are filled. */
const MOMENT_PARTS = ['year', 'month', 'day', 'circa', 'margin', 'calendar'] as const

/**
 * Write one end of a date into the form's group of fields (`momentGroup`) — a click of the contributor's, on what
 * Wikidata gives.
 * @returns how to fill a group, by its path
 */
export function useFillMoment(): (group: string, moment: HistoricalMoment) => void {
  const { dispatchFields, setModified } = useForm()
  return (group, moment) => {
    for (const part of MOMENT_PARTS) {
      // The calendar keeps the form's default when Wikidata gives no day: it only matters for one.
      if (part === 'calendar' && moment.calendar === null) continue
      dispatchFields({ type: 'UPDATE', path: `${group}.${part}`, value: moment[part] })
    }
    setModified(true)
  }
}
