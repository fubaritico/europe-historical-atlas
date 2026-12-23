import type { ContentTerritory } from '@europe-historical-atlas/core/data/contentFormat'

/**
 * The years a record exists between, a year the CMS does not give shown as « … ».
 * @param record - the record
 * @returns « 602 – 1453 », « … – 1453 », or an empty text when the CMS gives neither
 */
export function yearsText(record: Pick<ContentTerritory, 'existsFrom' | 'existsTo'>): string {
  const from = record.existsFrom ?? null
  const to = record.existsTo ?? null
  return from === null && to === null ? '' : `${String(from ?? '…')} – ${String(to ?? '…')}`
}
