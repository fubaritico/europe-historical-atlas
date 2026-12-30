import { useTranslation } from '../../../hooks/useTranslation'
import { IMPORT_TERRITORIES_MESSAGES } from '../i18n'

import { ImportRowBox } from './ImportRowBox'

import type { ImportRow, TickState } from '../../../utils/territoryImport'

/**
 * The records the search keeps, as their chains, a box each (CARTO-736) — or the sentence that says none answers.
 * @param props - the rows shown, the search, the state of each box and the click
 * @param props.rows - the rows the search keeps
 * @param props.query - what the author typed
 * @param props.states - each box, by record: checked, unchecked, or mixed (some vassal below unticked)
 * @param props.onToggle - a row was clicked
 * @returns the list
 */
export function ImportList({
  rows,
  query,
  states,
  onToggle,
}: {
  rows: readonly ImportRow[]
  query: string
  states: ReadonlyMap<number, TickState>
  onToggle: (id: number) => void
}) {
  // Context
  const t = useTranslation(IMPORT_TERRITORIES_MESSAGES)

  // Render
  if (rows.length === 0)
    return <p className="short-dialogue__text">{t('nothingFound', { query: query.trim() })}</p>
  return (
    <ul className="import-territories__list" aria-label={t('title')}>
      {rows.map((row) => (
        <ImportRowBox
          key={row.territory.id}
          row={row}
          state={states.get(row.territory.id) ?? 'unchecked'}
          onToggle={onToggle}
        />
      ))}
    </ul>
  )
}
