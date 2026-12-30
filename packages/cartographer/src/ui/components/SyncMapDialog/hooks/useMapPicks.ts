import { useState } from 'react'

import { pickCount, pickForAll, picksHeld } from '@europe-historical-atlas/core/data/mapSync'

import { togglePick } from '../../../utils/togglePick'

import type { MapDifference, MapPicks } from '@europe-historical-atlas/core/data/mapSync'
import type { SyncField, SyncSide } from '@europe-historical-atlas/core/data/territorySync'

/** The sides picked, and how they change. */
export interface HeldPicks {
  /** The sides picked. */
  picks: MapPicks
  /** How many values are picked. */
  picked: number
  /**
   * Tick or untick a side of a territory's field.
   * @param territory - the territory
   * @param field - the field
   * @param side - the side
   */
  toggle: (territory: string, field: SyncField, side: SyncSide) => void
  /**
   * Pick a side of a field for every territory, or none.
   * @param field - the field
   * @param side - the side, `null` for none
   */
  pickAll: (field: SyncField, side: SyncSide | null) => void
  /**
   * Forget the picks of the territories written: what was refused, or left when it stopped, keeps its own.
   * @param written - the territories, by id
   */
  forget: (written: ReadonlySet<string>) => void
}

/**
 * The sides picked for a whole map (CARTO-842): for every territory of a field at once, or one by one.
 * @param differences - what differs
 * @returns the picks, and the gestures
 */
export function useMapPicks(differences: readonly MapDifference[] | null): HeldPicks {
  // State
  const [ticked, setPicks] = useState<MapPicks>({})

  // Derived
  // A list read again may have lost what was ticked
  const picks = differences === null ? ticked : picksHeld(ticked, differences)
  const picked = pickCount(picks)

  // Handlers
  const toggle: HeldPicks['toggle'] = (territory, field, side) => {
    setPicks((held) => ({ ...held, [territory]: togglePick(held[territory] ?? {}, field, side) }))
  }
  const pickAll: HeldPicks['pickAll'] = (field, side) => {
    setPicks((held) => pickForAll(held, differences ?? [], field, side))
  }
  const forget = (written: ReadonlySet<string>): void => {
    setPicks((held) => Object.fromEntries(Object.entries(held).filter(([id]) => !written.has(id))))
  }

  // Return
  return { picks, picked, toggle, pickAll, forget }
}
