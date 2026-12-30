import type {
  SyncField,
  SyncPicks,
  SyncSide,
} from '@europe-historical-atlas/core/data/territorySync'

/**
 * Tick or untick a side of a field. **The dialogue's one rule** (the dev, 2026-12-23): a side ticked greys the other,
 * and unticking it gives the other back — so a field holds one side or none.
 * @param picks - the sides ticked
 * @param field - the field
 * @param side - the side clicked
 * @returns the sides ticked afterwards
 */
export function togglePick(picks: SyncPicks, field: SyncField, side: SyncSide): SyncPicks {
  const { [field]: held, ...others } = picks
  return held === side ? others : { ...others, [field]: side }
}
