import { useTranslation } from '../../../hooks/useTranslation'
import { SYNC_MAP_MESSAGES } from '../i18n'

import { FieldTabs } from './FieldTabs'

import type { MapSync } from '../hooks/useMapSync'

/**
 * What the dialogue holds: the reading, nothing to do, or what was refused and the differences by field.
 * @param props - the synchronisation
 * @param props.map - the synchronisation
 * @returns the body
 */
export function MapSyncBody({ map }: { map: MapSync }) {
  // Context
  const t = useTranslation(SYNC_MAP_MESSAGES)

  // Derived
  const { differences, refusals } = map

  // Render
  if (differences === null) return <p className="sync-territory__text">{t('reading')}</p>
  return (
    <>
      {refusals.length > 0 && (
        <div className="map-sync__refusals" role="alert">
          <p>{t('refusals', { count: refusals.length })}</p>
          <ul>
            {refusals.map(({ territory, name, reason }) => (
              <li key={territory}>{t('refusal', { name, reason: reason ?? t('mapRefused') })}</li>
            ))}
          </ul>
        </div>
      )}
      <p className="sync-territory__text map-sync__intro">
        {differences.length === 0 ? (
          t('nothing')
        ) : (
          <>
            {t('intro')}
            <br />
            {t('caution')}
          </>
        )}
      </p>
      <FieldTabs map={map} differences={differences} />
    </>
  )
}
