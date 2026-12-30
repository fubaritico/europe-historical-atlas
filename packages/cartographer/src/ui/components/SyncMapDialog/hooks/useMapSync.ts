import { useState } from 'react'

import { useSuzerainNames } from '../../../hooks/useSuzerainNames'
import { useSyncFailure } from '../../../hooks/useSyncFailure'
import { useTranslation } from '../../../hooks/useTranslation'
import { SYNC_MAP_MESSAGES } from '../i18n'
import { sendMapSync } from '../utils/sendMapSync'

import { useMapDifferences } from './useMapDifferences'
import { useMapPicks } from './useMapPicks'

import type { HeldPicks } from './useMapPicks'
import type { CartographerStoreHook } from '../../../../state/store'
import type { OfflineChannel } from '../../../utils/cmsChannel'
import type { MapSyncOutcome, SyncRefusal } from '../utils/sendMapSync'
import type { MapDifference } from '@europe-historical-atlas/core/data/mapSync'

/** What the whole map's synchronisation shows and does. */
export interface MapSync extends Omit<HeldPicks, 'forget'> {
  /** What differs, or `null` while the CMS is read. */
  differences: readonly MapDifference[] | null
  /** How far the writing is, or `null` when nothing is being written. */
  progress: { readonly done: number; readonly count: number } | null
  /** The polities the last synchronisation could not write. */
  refusals: readonly SyncRefusal[]
  /** Write what is picked, then read the differences left. */
  synchronize: () => void
  /**
   * Name a suzerain.
   * @param territory - its territory's number
   * @returns « royaume de France (Q70972) »
   */
  suzerainName: (territory: number) => string
}

/**
 * The whole map's synchronisation wired to the store and the CMS (CARTO-842): the sides picked, and their writing. The CMS
 * is read again after it, so the list only ever shows what still differs.
 * @param store - the store
 * @param channel - the CMS
 * @param onClose - closes the dialogue
 * @returns what the dialogue shows and does
 */
export function useMapSync(
  store: CartographerStoreHook,
  channel: OfflineChannel,
  onClose: () => void
): MapSync {
  // Context
  const t = useTranslation(SYNC_MAP_MESSAGES)

  // State
  const { differences, readAgain, leaveOut } = useMapDifferences(store, channel, onClose)

  const { forget, ...held } = useMapPicks(differences)
  const [progress, setProgress] = useState<MapSync['progress']>(null)
  const [refusals, setRefusals] = useState<readonly SyncRefusal[]>([])

  // Derived
  const suzerainName = useSuzerainNames(store)

  // Handlers
  const fail = useSyncFailure(channel)
  const settle = ({ refusals: refused, stopped, written }: MapSyncOutcome): Promise<void> => {
    setRefusals(refused)
    forget(written)
    // The boxes wait until the list is read again: a value of the old one would be written over the new
    if (stopped === null) return readAgain()
    // The CMS cannot be read again: what is written leaves the list, the rest stays to be sent
    fail.said(stopped)
    leaveOut(held.picks, written)
    return Promise.resolve()
  }
  const synchronize = (): void => {
    const { cmsSending, setCmsSending } = store.getState()
    if (differences === null || cmsSending) {
      console.warn('[Cartographer] [Synchronize] declined: the CMS is being read or written')
      return
    }
    setCmsSending(true)
    setRefusals([])
    const onProgress = (done: number, count: number): void => {
      setProgress({ done, count })
    }
    sendMapSync(channel, store.getState, {
      differences,
      picks: held.picks,
      label: t('step'),
      onProgress,
    })
      .then(settle)
      .catch(fail.thrown)
      .finally(() => {
        setCmsSending(false)
        setProgress(null)
      })
  }

  // Return
  return { ...held, differences, progress, refusals, synchronize, suzerainName }
}
