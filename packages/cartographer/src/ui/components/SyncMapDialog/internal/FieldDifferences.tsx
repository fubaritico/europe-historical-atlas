import { TERRITORY_MESSAGES } from '../../../../i18n/territory'
import { useTranslation } from '../../../hooks/useTranslation'
import { SYNC_TERRITORY_MESSAGES } from '../../../i18n/syncTerritory'
import { syncValueText } from '../../../utils/syncValueText'
import { SYNC_MAP_MESSAGES } from '../i18n'

import { DifferenceLine } from './DifferenceLine'
import { ForAll } from './ForAll'

import type { MapSync } from '../hooks/useMapSync'
import type { DifferenceLineData } from '../utils/linesOf'
import type { SyncField, SyncRow, SyncSide } from '@europe-historical-atlas/core/data/territorySync'

/**
 * A field's differences: the side picked for all of them, then one line a territory — its name, the map's value, the CMS's.
 * @param props - the field
 * @param props.field - the field
 * @param props.lines - the territories that differ on it
 * @param props.map - the picks and the gestures
 * @returns the panel
 */
export function FieldDifferences({
  field,
  lines,
  map,
}: {
  field: SyncField
  lines: readonly DifferenceLineData[]
  map: MapSync
}) {
  // Context
  const t = useTranslation(SYNC_MAP_MESSAGES)
  const sync = useTranslation(SYNC_TERRITORY_MESSAGES)
  const territory = useTranslation(TERRITORY_MESSAGES)

  // Derived
  const words = { t: sync, territory, suzerainName: map.suzerainName }
  const writing = map.progress !== null

  // Handlers
  /**
   * A side's value, or why it cannot be taken yet.
   * @param row - the field
   * @param side - the side
   * @returns the text
   */
  const textOf = (row: SyncRow, side: SyncSide): string => {
    const value = syncValueText(field, row[side], words)
    const { first } = row[side]
    return first === null ? value : t(first, { value })
  }

  const handleAll = (side: SyncSide | null): void => {
    map.pickAll(field, side)
  }

  // Render
  return (
    <>
      <ForAll disabled={writing} onPick={handleAll} />
      <ul className="map-check__rows">
        {lines.map((line) => (
          <DifferenceLine
            key={line.territory}
            line={line}
            picked={map.picks[line.territory]?.[field]}
            texts={{ map: textOf(line.row, 'map'), cms: textOf(line.row, 'cms') }}
            disabled={writing}
            onToggle={map.toggle}
          />
        ))}
      </ul>
    </>
  )
}
