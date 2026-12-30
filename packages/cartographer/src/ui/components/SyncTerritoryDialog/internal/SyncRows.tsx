import { TERRITORY_MESSAGES } from '../../../../i18n/territory'
import { useTranslation } from '../../../hooks/useTranslation'
import { SYNC_TERRITORY_MESSAGES } from '../../../i18n/syncTerritory'
import { syncValueText } from '../../../utils/syncValueText'

import { SyncRowLine } from './SyncRowLine'

import type { TerritorySync } from '../hooks/useTerritorySync'
import type { SyncRow } from '@europe-historical-atlas/core/data/territorySync'

/**
 * The fields of the two sides, one row each, the map's boxes on the left and the CMS's on the right.
 * @param props - the synchronisation
 * @param props.sync - the rows, the sides ticked and the gestures
 * @returns the rows
 */
export function SyncRows({ sync }: { sync: TerritorySync }) {
  // Context
  const t = useTranslation(SYNC_TERRITORY_MESSAGES)
  const territory = useTranslation(TERRITORY_MESSAGES)

  // Derived
  const words = { t, territory, suzerainName: sync.suzerainName }

  // Handlers
  /**
   * The middle column of a row: the value picked, else the one both sides hold, else what is to be done.
   * @param row - the row
   * @returns the text, and whether it is a value
   */
  const middleOf = (row: SyncRow): { value: string; settled: boolean } => {
    const picked = sync.picks[row.field]
    if (picked !== undefined)
      return { value: syncValueText(row.field, row[picked], words), settled: true }
    if (row.same) return { value: syncValueText(row.field, row.map, words), settled: true }
    const first = row.map.first ?? row.cms.first
    const value = first === null ? t('select') : t(first, { name: sync.waitingSuzerain(first) })
    return { value, settled: false }
  }

  // Render
  return (
    <>
      <div className="sync-territory__sides" aria-hidden="true">
        <span>{t('map')}</span>
        <span>{t('cms')}</span>
      </div>
      <ul className="sync-territory__rows">
        {sync.rows.map((row) => {
          const label = t('field', { field: row.field })
          const said = (side: 'map' | 'cms') =>
            t('side', { field: label, side, value: syncValueText(row.field, row[side], words) })
          return (
            <SyncRowLine
              key={row.field}
              row={row}
              label={label}
              picked={sync.picks[row.field]}
              {...middleOf(row)}
              sides={{ map: said('map'), cms: said('cms') }}
              onToggle={sync.toggle}
            />
          )
        })}
      </ul>
    </>
  )
}
