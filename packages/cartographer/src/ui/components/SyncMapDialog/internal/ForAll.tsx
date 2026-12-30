import { Button } from '@fubaritico/react/Button'

import { useTranslation } from '../../../hooks/useTranslation'
import { SYNC_MAP_MESSAGES } from '../i18n'

import type { SyncSide } from '@europe-historical-atlas/core/data/territorySync'

/**
 * « For all »: the map, the CMS, or no side, for every line of a field.
 * @param props - the gesture
 * @param props.disabled - whether the buttons wait — a writing is on its way
 * @param props.onPick - called with the side, `null` for none
 * @returns the row of buttons
 */
export function ForAll({
  disabled,
  onPick,
}: {
  disabled: boolean
  onPick: (side: SyncSide | null) => void
}) {
  // Context
  const t = useTranslation(SYNC_MAP_MESSAGES)

  // Handlers
  const handleMap = () => {
    onPick('map')
  }
  const handleCms = () => {
    onPick('cms')
  }
  const handleNone = () => {
    onPick(null)
  }

  // Render
  return (
    <div className="map-sync__all" role="group" aria-label={t('forAll')}>
      <span aria-hidden="true">{t('forAll')}</span>
      <Button type="button" variant="secondary" disabled={disabled} onClick={handleMap}>
        {t('allMap')}
      </Button>
      <Button type="button" variant="secondary" disabled={disabled} onClick={handleCms}>
        {t('allCms')}
      </Button>
      <Button type="button" variant="secondary" disabled={disabled} onClick={handleNone}>
        {t('allNone')}
      </Button>
    </div>
  )
}
