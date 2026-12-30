import { useState } from 'react'

import { syncRows } from '@europe-historical-atlas/core/data/politySync'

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
} from '@europe-historical-atlas/core/data/politySync'
import type { YearPolity } from '@europe-historical-atlas/core/data/yearFormat'

/** What « Synchronize territory » shows and does. */
export interface PolitySync {
  /** Where the CMS's side stands. */
  phase: SyncPhase
  /** The fields, once a territory is compared. */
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
   * Compare the polity with a territory chosen or created.
   * @param territory - its number
   */
  choose: (territory: number) => void
  /** Look for another territory than the one found. */
  searchAgain: () => void
  /** Write the values picked, in the CMS then on the map, and close. */
  synchronize: () => void
  /**
   * Name a suzerain.
   * @param territory - its territory's number
   * @returns « royaume de France (Q70972) »
   */
  suzerainName: (territory: number) => string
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
 * « Synchronize territory » wired to the store and the CMS (CARTO-794).
 * @param store - the store
 * @param channel - the CMS
 * @param polity - the polity
 * @param onClose - closes the dialogue
 * @returns what the dialogue shows and does
 */
export function usePolitySync(
  store: CartographerStoreHook,
  channel: OfflineChannel,
  polity: YearPolity,
  onClose: () => void
): PolitySync {
  // State
  const { phase, choose, searchAgain } = useSyncReading(store, channel, polity, onClose)
  const [picks, setPicks] = useState<SyncPicks>({})
  const { sending, send } = useSyncSending(store, channel, onClose)

  // Derived
  const suzerainName = useSuzerainNames(store)
  const { polities } = store.getState().document
  const compared = phase.kind === 'compare' ? phase.territory : null
  const rows = compared === null ? [] : syncRows(polity, polities, compared)
  const suzerain = polities.find(({ id }) => id === polity.suzerain)
  const waits = rows.some(({ map }) => map.first === 'tieSuzerain')

  // Handlers
  const synchronize = (): void => {
    if (compared !== null) send({ polity, territory: compared.id, rows, picks })
  }
  const waitingSuzerain = (first: SyncFirst): string =>
    first === 'tieSuzerain' ? (suzerain?.name ?? '') : suzerainName(Number(compared?.suzerain ?? 0))
  const syncSuzerain = (): void => {
    if (suzerain !== undefined) store.getState().openPolitySync(suzerain.id)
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
