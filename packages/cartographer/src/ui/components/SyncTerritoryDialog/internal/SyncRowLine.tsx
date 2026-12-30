import { Checkbox } from '@fubaritico/react/Checkbox'

import type { SyncField, SyncRow, SyncSide } from '@europe-historical-atlas/core/data/territorySync'

/** What a row shows. */
export interface SyncRowLineProps {
  /** The field, as the two sides hold it. */
  row: SyncRow
  /** The field's name. */
  label: string
  /** The side ticked, if any. */
  picked: SyncSide | undefined
  /** The middle column: the value kept, or what is still to do. */
  value: string
  /** Whether the middle column shows a value, rather than an invitation to pick one. */
  settled: boolean
  /** What each box takes, said in full — at the pointer and to a screen reader. */
  sides: Record<SyncSide, string>
  /**
   * A box was clicked.
   * @param field - the field
   * @param side - the side
   */
  onToggle: (field: SyncField, side: SyncSide) => void
}

/**
 * A field of « Synchronize record »: the map's box, the value kept, the CMS's box (the dev's mockup, 2026-12-23). A side
 * ticked greys the other; a side the other cannot name yet waits for what the row says.
 * @param props - the row
 * @param props.row
 * @param props.label
 * @param props.picked
 * @param props.value
 * @param props.settled
 * @param props.sides
 * @param props.onToggle
 * @returns the row
 */
export function SyncRowLine({
  row,
  label,
  picked,
  value,
  settled,
  sides,
  onToggle,
}: SyncRowLineProps) {
  // Handlers
  const waits = (side: SyncSide) =>
    (side === 'map' ? 'cms' : 'map') === picked || row[side].first !== null

  const handleMap = () => {
    onToggle(row.field, 'map')
  }
  const handleCms = () => {
    onToggle(row.field, 'cms')
  }

  // Render
  return (
    <li className="sync-territory__row">
      <span title={sides.map}>
        <Checkbox
          label={label}
          aria-label={sides.map}
          checked={picked === 'map'}
          disabled={waits('map')}
          onChange={handleMap}
        />
      </span>
      <span className="sync-territory__value" data-settled={settled}>
        {value}
      </span>
      <span title={sides.cms}>
        <Checkbox
          label={label}
          aria-label={sides.cms}
          checked={picked === 'cms'}
          disabled={waits('cms')}
          onChange={handleCms}
        />
      </span>
    </li>
  )
}
