import { Checkbox } from '@fubaritico/react/Checkbox'

import { useTranslation } from '../../../hooks/useTranslation'
import { SYNC_TERRITORY_MESSAGES } from '../../../i18n/syncTerritory'
import { SYNC_MAP_MESSAGES } from '../i18n'

import type { DifferenceLineData } from '../utils/linesOf'
import type { SyncField, SyncSide } from '@europe-historical-atlas/core/data/territorySync'

/** What a line shows. */
export interface DifferenceLineProps {
  /** The territory and its field. */
  line: DifferenceLineData
  /** The side ticked, if any. */
  picked: SyncSide | undefined
  /** Each side's value, worded. */
  texts: Record<SyncSide, string>
  /** Whether the boxes wait — a writing is on its way. */
  disabled: boolean
  /**
   * A box was clicked.
   * @param territory - the territory
   * @param field - the field
   * @param side - the side
   */
  onToggle: (territory: string, field: SyncField, side: SyncSide) => void
}

/**
 * A territory of the list: its name, the map's box and the CMS's, each with its value. A side ticked greys the other, as in
 * « Synchronize record »; a side the other cannot name yet waits.
 * @param props - the line
 * @param props.line
 * @param props.picked
 * @param props.texts
 * @param props.disabled
 * @param props.onToggle
 * @returns the line
 */
export function DifferenceLine({ line, picked, texts, disabled, onToggle }: DifferenceLineProps) {
  // Context
  const t = useTranslation(SYNC_MAP_MESSAGES)
  const sync = useTranslation(SYNC_TERRITORY_MESSAGES)

  // Derived
  const { territory, name, row } = line
  const field = sync('field', { field: row.field })

  // Handlers
  /**
   * What a box is given.
   * @param side - its side
   * @returns its props
   */
  const boxOf = (side: SyncSide) => ({
    label: texts[side],
    'aria-label': t('territory', { name, side: sync('side', { field, side, value: texts[side] }) }),
    checked: picked === side,
    disabled: disabled || row[side].first !== null || picked === (side === 'map' ? 'cms' : 'map'),
    onChange: () => {
      onToggle(territory, row.field, side)
    },
  })

  // Render
  return (
    <li className="map-sync__row">
      <span className="map-sync__name">{name}</span>
      <Checkbox size="sm" {...boxOf('map')} />
      <Checkbox size="sm" {...boxOf('cms')} />
    </li>
  )
}
