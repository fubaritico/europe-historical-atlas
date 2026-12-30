import { Button } from '@fubaritico/react/Button'
import { Card } from '@fubaritico/react/Card'
import { Modal } from '@fubaritico/react/Modal'

import { useTranslation } from '../../../hooks/useTranslation'
import { ACTION_MESSAGES } from '../../../i18n/actions'
import { SYNC_TERRITORY_MESSAGES } from '../../../i18n/syncTerritory'
import { useTerritorySync } from '../hooks/useTerritorySync'

import { SyncBody } from './SyncBody'

import type { CartographerStoreHook } from '../../../../state/store'
import type { WikidataSource } from '../../../../wikidata/wikidataSource'
import type { OfflineChannel } from '../../../utils/cmsChannel'
import type { YearTerritory } from '@europe-historical-atlas/core/data/yearFormat'

/** What an open dialogue needs. */
export interface OpenSyncProps {
  /** The store the territory is read from and written to. */
  store: CartographerStoreHook
  /** The CMS. */
  channel: OfflineChannel
  /** The territory. */
  territory: YearTerritory
  /** Where Wikidata is read from. */
  wikidata: WikidataSource
  /** Close it. */
  onClose: () => void
}

/**
 * « Synchronize record », open on a territory — mounted anew for each, so nothing ticked passes from one to the next.
 * @param props - the store, the CMS, the territory, Wikidata and the closing
 * @param props.store - the store
 * @param props.channel - the CMS
 * @param props.territory - the territory
 * @param props.wikidata - where Wikidata is read from
 * @param props.onClose - closes it
 * @returns the dialogue
 */
export function OpenSync({ store, channel, territory, wikidata, onClose }: OpenSyncProps) {
  // Context
  const t = useTranslation(SYNC_TERRITORY_MESSAGES)
  const action = useTranslation(ACTION_MESSAGES)

  // State
  const sync = useTerritorySync(store, channel, territory, onClose)

  // Render
  return (
    <Modal isOpen onClose={onClose} aria-label={t('title')}>
      <div className="short-dialogue sync-territory">
        <Card>
          <Card.Header>{t('title')}</Card.Header>
          <Card.Body>
            <h3 className="sync-territory__name">{territory.name}</h3>
            <SyncBody sync={sync} store={store} territory={territory} wikidata={wikidata} />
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
