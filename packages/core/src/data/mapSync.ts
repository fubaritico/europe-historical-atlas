/**
 * A whole map brought to the same values as the CMS (CARTO-842): the list of what differs between its territories and their
 * records, and the side picked — for every territory at once, field by field, the exceptions by hand. One territory's rows
 * and what they write stay `territorySync`'s.
 *
 * Pure: the records are read by the caller, live from the CMS, in the map's year.
 */

import { syncRows, tiedTerritory } from './territorySync'

import type { SyncField, SyncPicks, SyncRow, SyncSide, SyncTerritory } from './territorySync'
import type { YearTerritory } from './yearFormat'

/** A territory of the map that differs from its record. */
export interface MapDifference {
  /** The territory's id. */
  readonly territory: string
  /** Its name on the map. */
  readonly name: string
  /** Its record's number. */
  readonly cmsId: number
  /** The fields that differ, in the dialogue's order. */
  readonly rows: readonly SyncRow[]
}

/** The sides picked, by territory: one absent is left as it is. */
export type MapPicks = Readonly<Record<string, SyncPicks>>

/**
 * What differs between a map and the CMS.
 *
 * **A territory tied to no record is not in the list**: nothing says what to compare it with — [Check this year] lists
 * those.
 * @param territories - the map's territories
 * @param records - every record of the CMS, as it stands in the map's year
 * @returns one entry a territory that differs, in the map's order
 */
export function mapDifferences(
  territories: readonly YearTerritory[],
  records: readonly SyncTerritory[]
): MapDifference[] {
  return territories.flatMap((territory): MapDifference[] => {
    const record = tiedTerritory(territory, records)
    if (record === null) return []
    const rows = syncRows(territory, territories, record).filter(({ same }) => !same)
    return rows.length === 0
      ? []
      : [{ territory: territory.id, name: territory.name, cmsId: record.id, rows }]
  })
}

/**
 * Whether a side can be picked for a field **without a look at it**: it holds a value, and the other side can name it. An
 * empty side is never picked for a whole map — a date the CMS does not know would erase the map's, an unknown suzerain
 * make a vassal sovereign —: the author ticks it by hand.
 * @param row - the field
 * @param side - the side
 * @returns whether it can
 */
function pickedForAll(row: SyncRow, side: SyncSide): boolean {
  return row[side].value !== null && row[side].first === null
}

/**
 * Pick a side of a field for every territory of the list — or none: the picks of that field are taken back.
 * @param picks - the sides picked
 * @param differences - what differs
 * @param field - the field
 * @param side - the side, `null` for none
 * @returns the sides picked afterwards — the other fields' as they were
 */
export function pickForAll(
  picks: MapPicks,
  differences: readonly MapDifference[],
  field: SyncField,
  side: SyncSide | null
): MapPicks {
  const next: Record<string, SyncPicks> = { ...picks }
  for (const { territory, rows } of differences) {
    const row = rows.find((each) => each.field === field)
    if (row === undefined) continue
    const { [field]: _held, ...others } = next[territory] ?? {}
    next[territory] =
      side !== null && pickedForAll(row, side) ? { ...others, [field]: side } : others
  }
  return next
}

/**
 * The sides picked that still mean something: a list read again may have lost a field, or hold a suzerain the other side
 * can no longer name.
 * @param picks - the sides picked
 * @param differences - what differs now
 * @returns the picks whose field is still listed and can be written
 */
export function picksHeld(picks: MapPicks, differences: readonly MapDifference[]): MapPicks {
  return Object.fromEntries(
    differences.map(({ territory, rows }) => {
      const held = picks[territory] ?? {}
      const kept = rows.flatMap(({ field, ...sides }) => {
        const side = held[field]
        return side === undefined || sides[side].first !== null ? [] : [[field, side] as const]
      })
      return [territory, Object.fromEntries(kept)]
    })
  )
}

/**
 * How many values are picked.
 * @param picks - the sides picked
 * @returns the count
 */
export function pickCount(picks: MapPicks): number {
  return Object.values(picks).reduce((count, each) => count + Object.keys(each).length, 0)
}

/**
 * What still differs once some territories are written, worked out without a reading — the CMS stopped answering: the fields
 * picked leave the list, the others stay. A territory written is tied to its record, so its number no longer differs.
 * @param differences - what differed
 * @param picks - the sides picked
 * @param written - the territories written, by id
 * @returns what is left
 */
export function differencesLeft(
  differences: readonly MapDifference[],
  picks: MapPicks,
  written: ReadonlySet<string>
): MapDifference[] {
  return differences.flatMap((difference) => {
    if (!written.has(difference.territory)) return [difference]
    const taken = picks[difference.territory] ?? {}
    const rows = difference.rows.filter(({ field }) => !(field in taken) && field !== 'cmsId')
    return rows.length === 0 ? [] : [{ ...difference, rows }]
  })
}
