import { useState } from 'react'

import { syncRows } from '@europe-historical-atlas/core/data/territorySync'

import { useSuzerainNames } from '../../../hooks/useSuzerainNames'
import { togglePick } from '../../../utils/togglePick'

import { useSyncReading } from './useSyncReading'
import { useSyncSending } from './useSyncSending'

import type { CartographerStoreHook } from '../../../../state/store'
import type { OfflineChannel } from '../../../utils/cmsChannel'
import type { SyncPhase } from '../utils/readSide'
import type {
  SyncField,
  SyncFirst,
  SyncPicks,
  SyncRow,
  SyncSide,
} from '@europe-historical-atlas/core/data/territorySync'
import type { YearTerritory } from '@europe-historical-atlas/core/data/yearFormat'

/** What « Synchronize record » shows and does. */
export interface TerritorySync {
  /** Where the CMS's side stands. */
  phase: SyncPhase
  /** The fields, once a record is compared. */
  rows: SyncRow[]
  /** The side ticked for each field. */
  picks: SyncPicks
  /** Whether the values are being written. */
  sending: boolean
  /**
   * Tick or untick a side of a field.
   * @param field - the field
   * @param side - the side
   */
  toggle: (field: SyncField, side: SyncSide) => void
  /**
   * Compare the territory with a record chosen or created.
   * @param record - its number
   */
  choose: (record: number) => void
  /** Look for another record than the one found. */
  searchAgain: () => void
  /** Write the values picked, in the CMS then on the map, and close. */
  synchronize: () => void
  /**
   * Name a suzerain.
   * @param record - its record's number
   * @returns « royaume de France (Q70972) »
   */
  suzerainName: (record: number) => string
  /**
   * Name the suzerain a side is waiting for.
   * @param first - what has to be done first
   * @returns its name
   */
  waitingSuzerain: (first: SyncFirst) => string
  /** Open the dialogue on the map's suzerain instead, or `null` when it is not what is waited for. */
  syncSuzerain: (() => void) | null
}

/**
 * « Synchronize record » wired to the store and the CMS (CARTO-794).
 * @param store - the store
 * @param channel - the CMS
 * @param territory - the territory
 * @param onClose - closes the dialogue
 * @returns what the dialogue shows and does
 */
export function useTerritorySync(
  store: CartographerStoreHook,
  channel: OfflineChannel,
  territory: YearTerritory,
  onClose: () => void
): TerritorySync {
  // State
  const { phase, choose, searchAgain } = useSyncReading(store, channel, territory, onClose)
  const [picks, setPicks] = useState<SyncPicks>({})
  const { sending, send } = useSyncSending(store, channel, onClose)

  // Derived
  const suzerainName = useSuzerainNames(store)
  const { territories } = store.getState().document
  const compared = phase.kind === 'compare' ? phase.territory : null
  const rows = compared === null ? [] : syncRows(territory, territories, compared)
  const suzerain = territories.find(({ id }) => id === territory.suzerain)
  const waits = rows.some(({ map }) => map.first === 'tieSuzerain')

  // Handlers
  const synchronize = (): void => {
    if (compared !== null) send({ territory, cmsId: compared.id, rows, picks })
  }
  const waitingSuzerain = (first: SyncFirst): string =>
    first === 'tieSuzerain' ? (suzerain?.name ?? '') : suzerainName(Number(compared?.suzerain ?? 0))
  const syncSuzerain = (): void => {
    if (suzerain !== undefined) store.getState().openTerritorySync(suzerain.id)
  }
  const handleAgain = (): void => {
    setPicks({})
    searchAgain()
  }
  const toggle = (field: SyncField, side: SyncSide): void => {
    setPicks((held) => togglePick(held, field, side))
  }

  // Return
  return {
    phase,
    rows,
    picks,
    sending,
    toggle,
    choose,
    searchAgain: handleAgain,
    synchronize,
    suzerainName,
    waitingSuzerain,
    syncSuzerain: waits ? syncSuzerain : null,
  }
}
