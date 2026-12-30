import { useSyncFailure } from '../../../hooks/useSyncFailure'
import { useTranslation } from '../../../hooks/useTranslation'
import { SYNC_TERRITORY_MESSAGES } from '../../../i18n/syncTerritory'
import { sendSync } from '../utils/sendSync'

import type { CartographerStoreHook } from '../../../../state/store'
import type { OfflineChannel } from '../../../utils/cmsChannel'
import type { SyncOrder, SyncOutcome } from '../utils/sendSync'

/**
 * [Synchronize]: the values picked written on both sides, then the dialogue closed. A failure keeps it open, what was
 * ticked with it, and is said on screen; a document that refuses is a defect, said loudly too.
 * @param store - the store
 * @param channel - the CMS
 * @param onClose - closes the dialogue
 * @returns whether the values are being written, and the gesture
 */
export function useSyncSending(
  store: CartographerStoreHook,
  channel: OfflineChannel,
  onClose: () => void
) {
  // Store
  const sending = store((state) => state.cmsSending)

  // Store actions
  const setSending = store((state) => state.setCmsSending)

  // Context
  const t = useTranslation(SYNC_TERRITORY_MESSAGES)

  // Handlers
  const fail = useSyncFailure(channel)
  const settle = (outcome: SyncOutcome, { id, name }: SyncOrder['territory']): void => {
    if (outcome === 'done') {
      // Closed meanwhile, another territory's may be open: it is not this answer's to close
      if (store.getState().territorySync === id) onClose()
    } else if (outcome === 'mapRefused') {
      console.error(`[Cartographer] the document refused the values synchronised on ${name}`)
      channel.report({ tone: 'alarm', topic: 'cms', text: t('mapRefused', { name }) })
    } else fail.said(outcome)
  }
  const send = (order: SyncOrder): void => {
    if (sending) {
      console.warn('[Cartographer] [Synchronize] declined: a write to the CMS is on its way')
      return
    }
    setSending(true)
    sendSync(channel, store.getState, order, (name) => t('step', { name })).then(
      (outcome) => {
        setSending(false)
        settle(outcome, order.territory)
      },
      (error: unknown) => {
        setSending(false)
        fail.thrown(error)
      }
    )
  }

  // Return
  return { sending, send }
}
