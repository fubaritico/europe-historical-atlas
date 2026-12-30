import { useEffect, useEffectEvent, useRef, useState } from 'react'

import { differencesLeft, mapDifferences } from '@europe-historical-atlas/core/data/mapSync'

import { useSyncFailure } from '../../../hooks/useSyncFailure'

import type { SyncFailure } from '../../../../persistence/cmsSync'
import type { CartographerStoreHook } from '../../../../state/store'
import type { OfflineChannel } from '../../../utils/cmsChannel'
import type { MapDifference, MapPicks } from '@europe-historical-atlas/core/data/mapSync'

/** What a reading of the CMS gives. */
type Reading =
  /** What differs. */
  | { ok: true; differences: MapDifference[] }
  /** Why it could not be read. */
  | { ok: false; failure: SyncFailure }

/**
 * Read the CMS and compare it with the map as it stands once the answers are there. The list the rest of the chrome reads
 * is kept as fresh as the comparison.
 * @param store - the store the records are written to
 * @param channel - the CMS
 * @returns what differs, or the failure
 */
async function readDifferences(
  store: CartographerStoreHook,
  channel: Pick<OfflineChannel, 'sync' | 'territories'>
): Promise<Reading> {
  const [listed, answer] = await Promise.all([
    channel.territories.list(),
    channel.sync.readAll(store.getState().document.year),
  ])
  if (listed.kind !== 'read') return { ok: false, failure: listed }
  if (answer.kind !== 'read') return { ok: false, failure: answer }
  store.getState().setCmsTerritories(listed.territories)
  const { territories } = store.getState().document
  return { ok: true, differences: mapDifferences(territories, answer.territories) }
}

/** The differences, and the two ways they change. */
export interface MapDifferences {
  /** What differs, or `null` until the CMS is read. */
  differences: readonly MapDifference[] | null
  /**
   * Read the CMS again.
   * @returns once the list is what the CMS now says, or the dialogue is closed on a failure
   */
  readAgain: () => Promise<void>
  /**
   * Take what is written out of the list, without a reading.
   * @param picks - the sides picked
   * @param written - the territories written, by id
   */
  leaveOut: (picks: MapPicks, written: ReadonlySet<string>) => void
}

/**
 * What differs between the map and the CMS (CARTO-842): read when the dialogue opens, and again when asked. **A reading
 * that fails closes the dialogue**, said on screen (`useSyncFailure`); one that answers once it is closed is dropped.
 * @param store - the store
 * @param channel - the CMS
 * @param onClose - closes the dialogue
 * @returns the differences, and the two ways they change
 */
export function useMapDifferences(
  store: CartographerStoreHook,
  channel: OfflineChannel,
  onClose: () => void
): MapDifferences {
  // Refs
  const isOpen = useRef(false)

  // State
  const [differences, setDifferences] = useState<readonly MapDifference[] | null>(null)

  // Handlers
  const fail = useSyncFailure(channel)
  const readAgain = (): Promise<void> =>
    readDifferences(store, channel)
      .then((read) => {
        if (!isOpen.current) return
        if (read.ok) setDifferences(read.differences)
        else {
          fail.said(read.failure)
          onClose()
        }
      })
      .catch((error: unknown) => {
        if (!isOpen.current) return
        fail.thrown(error)
        onClose()
      })
  const leaveOut = (picks: MapPicks, written: ReadonlySet<string>): void => {
    setDifferences((held) => (held === null ? null : differencesLeft(held, picks, written)))
  }

  // Effects
  const open = useEffectEvent(readAgain)
  useEffect(() => {
    isOpen.current = true
    void open()
    return () => {
      isOpen.current = false
    }
  }, [])

  // Return
  return { differences, readAgain, leaveOut }
}
