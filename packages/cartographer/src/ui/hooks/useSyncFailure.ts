import { SYNC_TERRITORY_MESSAGES } from '../i18n/syncTerritory'

import { useTranslation } from './useTranslation'

import type { SyncFailure } from '../../persistence/cmsSync'
import type { OfflineChannel } from '../utils/cmsChannel'

/**
 * How a failure of the synchronisation is said (`rules/error-handling.md`): the session's dialogue for a session refused,
 * the alarm dialogue for the CMS not started or refusing, and a `console.error` besides when the dev server itself failed.
 * @param channel - the CMS
 * @returns the two ways to say one: an answer that failed, and what was thrown
 */
export function useSyncFailure(channel: OfflineChannel) {
  // Context
  const t = useTranslation(SYNC_TERRITORY_MESSAGES)

  // Handlers
  const said = (failure: SyncFailure): void => {
    console.warn(`[Cartographer] the synchronisation with the CMS: ${failure.kind}`)
    if (failure.kind === 'signedOut') {
      channel.sessionLost()
      return
    }
    const text =
      failure.kind === 'offline' ? t('offline') : t('refused', { reason: failure.reason })
    channel.report({ tone: 'alarm', topic: 'cms', text })
  }
  const thrown = (error: unknown): void => {
    console.error('[Cartographer] the synchronisation with the CMS failed', error)
    said({ kind: 'refused', reason: error instanceof Error ? error.message : String(error) })
  }

  // Return
  return { said, thrown }
}
