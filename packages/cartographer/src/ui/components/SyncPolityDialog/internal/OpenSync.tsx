import { Button } from '@fubaritico/react/Button'
import { Card } from '@fubaritico/react/Card'
import { Modal } from '@fubaritico/react/Modal'

import { useTranslation } from '../../../hooks/useTranslation'
import { ACTION_MESSAGES } from '../../../i18n/actions'
import { SYNC_POLITY_MESSAGES } from '../../../i18n/syncPolity'
import { usePolitySync } from '../hooks/usePolitySync'

import { SyncBody } from './SyncBody'

import type { CartographerStoreHook } from '../../../../state/store'
import type { WikidataSource } from '../../../../wikidata/wikidataSource'
import type { OfflineChannel } from '../../../utils/cmsChannel'
import type { YearPolity } from '@europe-historical-atlas/core/data/yearFormat'

/** What an open dialogue needs. */
export interface OpenSyncProps {
  /** The store the polity is read from and written to. */
  store: CartographerStoreHook
  /** The CMS. */
  channel: OfflineChannel
  /** The polity. */
  polity: YearPolity
  /** Where Wikidata is read from. */
  wikidata: WikidataSource
  /** Close it. */
  onClose: () => void
}

/**
 * « Synchronize territory », open on a polity — mounted anew for each, so nothing ticked passes from one to the next.
 * @param props - the store, the CMS, the polity, Wikidata and the closing
 * @param props.store - the store
 * @param props.channel - the CMS
 * @param props.polity - the polity
 * @param props.wikidata - where Wikidata is read from
 * @param props.onClose - closes it
 * @returns the dialogue
 */
export function OpenSync({ store, channel, polity, wikidata, onClose }: OpenSyncProps) {
  // Context
  const t = useTranslation(SYNC_POLITY_MESSAGES)
  const action = useTranslation(ACTION_MESSAGES)

  // State
  const sync = usePolitySync(store, channel, polity, onClose)

  // Render
  return (
    <Modal isOpen onClose={onClose} aria-label={t('title')}>
      <div className="short-dialogue sync-polity">
        <Card>
          <Card.Header>{t('title')}</Card.Header>
          <Card.Body>
            <h3 className="sync-polity__name">{polity.name}</h3>
            <SyncBody sync={sync} store={store} polity={polity} wikidata={wikidata} />
          </Card.Body>
          <Card.Footer align="center">
            <Button type="button" variant="secondary" onClick={onClose}>
              {action('cancel')}
            </Button>
            <Button
              type="button"
              disabled={sync.phase.kind !== 'compare' || sync.sending}
              onClick={sync.synchronize}
            >
              {sync.sending ? t('synchronizing') : t('synchronize')}
            </Button>
          </Card.Footer>
        </Card>
      </div>
    </Modal>
  )
}
