/**
 * A whole map brought to the same values as the CMS (CARTO-842): the list of what differs between its polities and their
 * territories, and the side picked — for every polity at once, field by field, the exceptions by hand. One polity's rows
 * and what they write stay `politySync`'s.
 *
 * Pure: the territories are read by the caller, live from the CMS, in the map's year.
 */

import { syncRows, tiedTerritory } from './politySync'

import type { SyncField, SyncPicks, SyncRow, SyncSide, SyncTerritory } from './politySync'
import type { YearPolity } from './yearFormat'

/** A polity of the map that differs from its territory. */
export interface MapDifference {
  /** The polity's id. */
  readonly polity: string
  /** Its name on the map. */
  readonly name: string
  /** Its territory's number. */
  readonly territory: number
  /** The fields that differ, in the dialogue's order. */
  readonly rows: readonly SyncRow[]
}

/** The sides picked, by polity: one absent is left as it is. */
export type MapPicks = Readonly<Record<string, SyncPicks>>

/**
 * What differs between a map and the CMS.
 *
 * **A polity tied to no territory is not in the list**: nothing says what to compare it with — [Check this year] lists
 * those.
 * @param polities - the map's polities
 * @param territories - every territory of the CMS, as it stands in the map's year
 * @returns one entry a polity that differs, in the map's order
 */
export function mapDifferences(
  polities: readonly YearPolity[],
  territories: readonly SyncTerritory[]
): MapDifference[] {
  return polities.flatMap((polity): MapDifference[] => {
    const territory = tiedTerritory(polity, territories)
    if (territory === null) return []
    const rows = syncRows(polity, polities, territory).filter(({ same }) => !same)
    return rows.length === 0
      ? []
      : [{ polity: polity.id, name: polity.name, territory: territory.id, rows }]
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
 * Pick a side of a field for every polity of the list — or none: the picks of that field are taken back.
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
  for (const { polity, rows } of differences) {
    const row = rows.find((each) => each.field === field)
    if (row === undefined) continue
    const { [field]: _held, ...others } = next[polity] ?? {}
    next[polity] = side !== null && pickedForAll(row, side) ? { ...others, [field]: side } : others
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
    differences.map(({ polity, rows }) => {
      const held = picks[polity] ?? {}
      const kept = rows.flatMap(({ field, ...sides }) => {
        const side = held[field]
        return side === undefined || sides[side].first !== null ? [] : [[field, side] as const]
      })
      return [polity, Object.fromEntries(kept)]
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
 * What still differs once some polities are written, worked out without a reading — the CMS stopped answering: the fields
 * picked leave the list, the others stay. A polity written is tied to its territory, so its number no longer differs.
 * @param differences - what differed
 * @param picks - the sides picked
 * @param written - the polities written, by id
 * @returns what is left
 */
export function differencesLeft(
  differences: readonly MapDifference[],
  picks: MapPicks,
  written: ReadonlySet<string>
): MapDifference[] {
  return differences.flatMap((difference) => {
    if (!written.has(difference.polity)) return [difference]
    const taken = picks[difference.polity] ?? {}
    const rows = difference.rows.filter(({ field }) => !(field in taken) && field !== 'territory')
    return rows.length === 0 ? [] : [{ ...difference, rows }]
  })
}
