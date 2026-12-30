import { Checkbox } from '@fubaritico/react/Checkbox'

import { useTranslation } from '../../../hooks/useTranslation'
import { IMPORT_TERRITORIES_MESSAGES } from '../i18n'

import type { ImportRow, TickState } from '../../../utils/territoryImport'
import type { CSSProperties } from 'react'

/**
 * One record of the list (CARTO-736): its box, indented by its depth in its chain, its name, and what marks it — the
 * map has it already (ticked and greyed), or the sources put it under two suzerains, both named.
 * @param props - the row, its box, and the click
 * @param props.row - the record and its place in its chain
 * @param props.state - its box: checked, unchecked, or mixed — some vassal below unticked
 * @param props.onToggle - it was clicked
 * @returns the line
 */
export function ImportRowBox({
  row,
  state,
  onToggle,
}: {
  row: ImportRow
  state: TickState
  onToggle: (id: number) => void
}) {
  // Context
  const t = useTranslation(IMPORT_TERRITORIES_MESSAGES)

  // Derived
  const marks = [
    row.inMap === null ? null : t('inMap'),
    row.contested
      ? t('contested', {
          readings: row.readings
            .map(({ id, name }) => name ?? t('unlisted', { id: String(id) }))
            .join(' · '),
        })
      : null,
  ]
  const label = [row.territory.name, ...marks.filter((mark) => mark !== null)].join(' — ')
  const style = { '--territory-depth': row.depth } as CSSProperties

  // Handlers
  const handleChange = (): void => {
    onToggle(row.territory.id)
  }

  // Render
  return (
    <li className="import-territories__row" style={style}>
      <Checkbox
        size="sm"
        label={label}
        checked={state === 'checked'}
        indeterminate={state === 'mixed'}
        disabled={row.inMap !== null}
        onChange={handleChange}
      />
    </li>
  )
}
