import type { MapDifference } from '@europe-historical-atlas/core/data/mapSync'
import type { SyncField, SyncRow } from '@europe-historical-atlas/core/data/territorySync'

/** A territory that differs on a field. */
export interface DifferenceLineData {
  /** The territory's id. */
  territory: string
  /** Its name on the map. */
  name: string
  /** The field, as the two sides hold it. */
  row: SyncRow
}

/**
 * The territories that differ on a field.
 * @param differences - what differs
 * @param field - the field
 * @returns one line a territory, in the map's order
 */
export function linesOf(
  differences: readonly MapDifference[],
  field: SyncField
): DifferenceLineData[] {
  return differences.flatMap(({ territory, name, rows }) => {
    const row = rows.find((each) => each.field === field)
    return row === undefined ? [] : [{ territory, name, row }]
  })
}
