import { Button } from '@fubaritico/react/Button'

import { useTranslation } from '../../../hooks/useTranslation'
import { ACTION_MESSAGES } from '../../../i18n/actions'
import { SYNC_TERRITORY_MESSAGES } from '../../../i18n/syncTerritory'
import { SYNC_MAP_MESSAGES } from '../i18n'

import type { MapSync } from '../hooks/useMapSync'

/**
 * The dialogue's foot: how many values are picked — how far the writing is, while it writes —, then its two buttons.
 * @param props - the synchronisation and the closing
 * @param props.map - the synchronisation
 * @param props.onClose - closes the dialogue
 * @returns the foot, as a fragment
 */
export function MapSyncFooter({ map, onClose }: { map: MapSync; onClose: () => void }) {
  // Context
  const t = useTranslation(SYNC_MAP_MESSAGES)
  const sync = useTranslation(SYNC_TERRITORY_MESSAGES)
  const action = useTranslation(ACTION_MESSAGES)

  // Derived
  const { progress, picked } = map

  // Render
  return (
    <>
      <span className="map-sync__count" role="status">
        {progress === null ? t('picked', { count: picked }) : t('progress', { ...progress })}
      </span>
      <Button type="button" variant="secondary" disabled={progress !== null} onClick={onClose}>
        {action('close')}
      </Button>
      <Button type="button" disabled={picked === 0 || progress !== null} onClick={map.synchronize}>
        {sync('synchronize')}
      </Button>
    </>
  )
}
