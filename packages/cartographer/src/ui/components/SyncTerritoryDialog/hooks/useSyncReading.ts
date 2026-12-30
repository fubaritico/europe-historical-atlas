import { useEffect, useEffectEvent, useRef, useState } from 'react'

import { useSyncFailure } from '../../../hooks/useSyncFailure'
import { readTerritory, readTied } from '../utils/readSide'

import type { CartographerStoreHook } from '../../../../state/store'
import type { OfflineChannel } from '../../../utils/cmsChannel'
import type { SideRead, SyncPhase } from '../utils/readSide'
import type { YearTerritory } from '@europe-historical-atlas/core/data/yearFormat'

/**
 * The CMS's side of « Synchronize record »: read when the dialogue opens, and again for the record the author chooses.
 * A failure closes the dialogue and is said on screen (`useSyncFailure`); an answer that arrives after the dialogue
 * closed, or after a newer reading, is dropped.
 * @param store - the store the records are written to
 * @param channel - the CMS
 * @param territory - the territory
 * @param onClose - closes the dialogue
 * @returns where it stands, and the gestures
 */
export function useSyncReading(
  store: CartographerStoreHook,
  channel: OfflineChannel,
  territory: YearTerritory,
  onClose: () => void
) {
  // Refs
  const turn = useRef(0)

  // State
  const [phase, setPhase] = useState<SyncPhase>({ kind: 'reading' })

  // Handlers
  const fail = useSyncFailure(channel)
  const settle = (reading: Promise<SideRead>): void => {
    turn.current += 1
    const mine = turn.current
    reading
      .then((read) => {
        if (mine !== turn.current) return
        if (read.ok) setPhase(read.phase)
        else {
          fail.said(read.failure)
          onClose()
        }
      })
      .catch((error: unknown) => {
        if (mine !== turn.current) return
        fail.thrown(error)
        onClose()
      })
  }
  const choose = (id: number): void => {
    setPhase({ kind: 'reading' })
    settle(readTerritory(channel, id, store.getState().document.year))
  }
  const searchAgain = (): void => {
    setPhase({ kind: 'search' })
  }

  // Effects
  const open = useEffectEvent(() => {
    settle(readTied(channel, store.getState(), territory))
  })
  // Once a dialogue: it is mounted anew for each territory
  useEffect(() => {
    open()
    return () => {
      turn.current += 1
    }
  }, [])

  // Return
  return { phase, choose, searchAgain }
}
