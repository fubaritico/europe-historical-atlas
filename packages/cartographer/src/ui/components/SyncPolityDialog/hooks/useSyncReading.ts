import { useEffect, useEffectEvent, useRef, useState } from 'react'

import { useSyncFailure } from '../../../hooks/useSyncFailure'
import { readTerritory, readTied } from '../utils/readSide'

import type { CartographerStoreHook } from '../../../../state/store'
import type { OfflineChannel } from '../../../utils/cmsChannel'
import type { SideRead, SyncPhase } from '../utils/readSide'
import type { YearPolity } from '@europe-historical-atlas/core/data/yearFormat'

/**
 * The CMS's side of « Synchronize territory »: read when the dialogue opens, and again for the territory the author chooses.
 * A failure closes the dialogue and is said on screen (`useSyncFailure`); an answer that arrives after the dialogue
 * closed, or after a newer reading, is dropped.
 * @param store - the store the territories are written to
 * @param channel - the CMS
 * @param polity - the polity
 * @param onClose - closes the dialogue
 * @returns where it stands, and the gestures
 */
export function useSyncReading(
  store: CartographerStoreHook,
  channel: OfflineChannel,
  polity: YearPolity,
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
    settle(readTied(channel, store.getState(), polity))
  })
  // Once a dialogue: it is mounted anew for each polity
  useEffect(() => {
    open()
    return () => {
      turn.current += 1
    }
  }, [])

  // Return
  return { phase, choose, searchAgain }
}
