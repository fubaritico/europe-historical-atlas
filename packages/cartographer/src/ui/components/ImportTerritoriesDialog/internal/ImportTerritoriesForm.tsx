import { Button } from '@fubaritico/react/Button'
import { Card } from '@fubaritico/react/Card'
import { Input } from '@fubaritico/react/Input'
import { useState } from 'react'

import { useTranslation } from '../../../hooks/useTranslation'
import { ACTION_MESSAGES } from '../../../i18n/actions'
import {
  initiallyTicked,
  rowsMatching,
  tickState,
  toggleTicked,
} from '../../../utils/territoryImport'
import { IMPORT_TERRITORIES_MESSAGES } from '../i18n'

import { ImportList } from './ImportList'

import type { ImportRow } from '../../../utils/territoryImport'
import type { ChangeEvent } from 'react'

/** What the form needs. */
export interface ImportTerritoriesFormProps {
  /** The records as their chains at the map's year (`importRows`). */
  rows: readonly ImportRow[]
  /** The map's year, said when the CMS holds no link for it. */
  year: number
  /** Whether the CMS holds any link at the map's year: without, the list is flat, and it is said. */
  chained: boolean
  /**
   * Import the records ticked, and close.
   * @param ticked - their numbers
   */
  onImport: (ticked: ReadonlySet<number>) => void
  /** Close the dialogue. */
  close: () => void
}

/**
 * The dialogue's form, mounted for one opening (CARTO-736): what it does, a search, the records as their chains —
 * each with its box —, then how many are ticked, [Annuler] and [Importer].
 * @param props - the rows, the year, what importing and closing do
 * @param props.rows - the records as their chains
 * @param props.year - the map's year
 * @param props.chained - whether the CMS holds links at the year
 * @param props.onImport - import the ticked ones
 * @param props.close - close the dialogue
 * @returns the card
 */
export function ImportTerritoriesForm({
  rows,
  year,
  chained,
  onImport,
  close,
}: ImportTerritoriesFormProps) {
  // Context
  const t = useTranslation(IMPORT_TERRITORIES_MESSAGES)
  const action = useTranslation(ACTION_MESSAGES)

  // State
  const [query, setQuery] = useState('')
  const [ticked, setTicked] = useState<ReadonlySet<number>>(() => initiallyTicked(rows))

  // Derived
  const shown = rowsMatching(rows, query)
  // Each box's state read over every row, so a search never shows a suzerain checked for vassals it hides
  const states = new Map(
    rows.map((row, index) => [row.territory.id, tickState(ticked, rows, index)])
  )

  // Handlers
  const handleQuery = (event: ChangeEvent<HTMLInputElement>): void => {
    setQuery(event.target.value)
  }
  const handleToggle = (id: number): void => {
    setTicked((before) => toggleTicked(before, rows, id))
  }
  const handleImport = (): void => {
    onImport(ticked)
  }

  // Render
  return (
    <Card>
      <Card.Header>{t('title')}</Card.Header>
      <Card.Body>
        <p className="short-dialogue__text">{t('text')}</p>
        {chained ? null : (
          <p className="short-dialogue__text">{t('noLinks', { year: String(year) })}</p>
        )}
        <div className="list-filter">
          <Input label={t('search')} value={query} onChange={handleQuery} />
        </div>
        <ImportList rows={shown} query={query} states={states} onToggle={handleToggle} />
      </Card.Body>
      <Card.Footer align="end">
        <span className="import-territories__count">{t('count', { count: ticked.size })}</span>
        <Button type="button" variant="secondary" onClick={close}>
          {action('cancel')}
        </Button>
        <Button type="button" disabled={ticked.size === 0} onClick={handleImport}>
          {t('import')}
        </Button>
      </Card.Footer>
    </Card>
  )
}
