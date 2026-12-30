import { Card } from '@fubaritico/react/Card'
import { Modal } from '@fubaritico/react/Modal'
import { useState } from 'react'

import { useTranslation } from '../../../hooks/useTranslation'
import { useMapSync } from '../hooks/useMapSync'
import { SYNC_MAP_MESSAGES } from '../i18n'

import { MapSyncBody } from './MapSyncBody'
import { MapSyncFooter } from './MapSyncFooter'

import type { CartographerStoreHook } from '../../../../state/store'
import type { OfflineChannel } from '../../../utils/cmsChannel'
import type { SyntheticEvent } from 'react'

/**
 * The whole map's synchronisation, open. **It stays open while it writes**: closed, nobody would read what was refused.
 * ‹escape› is held back then; should the browser close it anyway — Chrome lets a second ‹escape› through —, it is opened
 * again, as `BakeDialog`.
 * @param props - the store, the CMS and the closing
 * @param props.store - the store
 * @param props.channel - the CMS
 * @param props.onClose - closes it
 * @returns the dialogue
 */
export function OpenMapSync({
  store,
  channel,
  onClose,
}: {
  store: CartographerStoreHook
  channel: OfflineChannel
  onClose: () => void
}) {
  // Context
  const t = useTranslation(SYNC_MAP_MESSAGES)

  // State
  const map = useMapSync(store, channel, onClose)
  // Raised when the browser closed the dialogue on its own while it writes: a new key mounts it, opened again
  const [reopened, setReopened] = useState(0)

  // Derived
  const writing = map.progress !== null

  // Handlers
  const handleClose = (): void => {
    if (writing) console.warn('[Cartographer] the map’s synchronisation stays open while it writes')
    else onClose()
  }
  const handleClosedByTheBrowser = (): void => {
    if (writing) setReopened((count) => count + 1)
    else onClose()
  }
  const handleCancel = (event: SyntheticEvent<HTMLDialogElement>): void => {
    if (writing) event.preventDefault()
  }

  // Render
  return (
    <Modal
      key={reopened}
      isOpen
      onClose={handleClosedByTheBrowser}
      onOverlayClick={handleClose}
      onCancel={handleCancel}
      aria-label={t('title')}
    >
      <div className="short-dialogue map-check map-sync">
        <Card>
          <Card.Header>{t('title')}</Card.Header>
          <Card.Body>
            <MapSyncBody map={map} />
          </Card.Body>
          <Card.Footer align="end">
            <MapSyncFooter map={map} onClose={handleClose} />
          </Card.Footer>
        </Card>
      </div>
    </Modal>
  )
}
