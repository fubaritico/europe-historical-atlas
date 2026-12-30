import { Badge } from '@fubaritico/react/Badge'
import { Tabs } from '@fubaritico/react/Tabs'

import { SYNC_FIELDS } from '@europe-historical-atlas/core/data/territorySync'

import { useTranslation } from '../../../hooks/useTranslation'
import { SYNC_TERRITORY_MESSAGES } from '../../../i18n/syncTerritory'
import { SYNC_MAP_MESSAGES } from '../i18n'
import { linesOf } from '../utils/linesOf'

import { FieldDifferences } from './FieldDifferences'

import type { MapSync } from '../hooks/useMapSync'
import type { MapDifference } from '@europe-historical-atlas/core/data/mapSync'

/**
 * One tab a field that differs somewhere, its count beside its name — a side is picked for a field at a time.
 * @param props - the synchronisation
 * @param props.map - the picks and the gestures
 * @param props.differences - what differs
 * @returns the tabs, or nothing when nothing differs
 */
export function FieldTabs({
  map,
  differences,
}: {
  map: MapSync
  differences: readonly MapDifference[]
}) {
  // Context
  const t = useTranslation(SYNC_MAP_MESSAGES)
  const sync = useTranslation(SYNC_TERRITORY_MESSAGES)

  // Derived
  const tabs = SYNC_FIELDS.map((field) => ({ field, lines: linesOf(differences, field) })).filter(
    ({ lines }) => lines.length > 0
  )
  const first = tabs[0]

  // Render
  if (first === undefined) return null
  return (
    <Tabs defaultValue={first.field}>
      <Tabs.List aria-label={t('fields')}>
        {tabs.map(({ field, lines }) => (
          <Tabs.Trigger key={field} value={field}>
            {sync('field', { field })}
            <Badge size="sm" variant="secondary-dark" className="map-check__count">
              {lines.length}
            </Badge>
          </Tabs.Trigger>
        ))}
      </Tabs.List>
      {tabs.map(({ field, lines }) => (
        <Tabs.Panel key={field} value={field} className="map-check__panel">
          <FieldDifferences field={field} lines={lines} map={map} />
        </Tabs.Panel>
      ))}
    </Tabs>
  )
}
