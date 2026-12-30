import { useTranslation } from '../../../hooks/useTranslation'
import { OVERRIDES_PANEL_MESSAGES } from '../i18n'

import { OverrideItem } from './OverrideItem'

import type { OverrideItemCallbacks } from './OverrideItem'
import type { OverrideRow } from '../utils/overrideRows'

/** What the list shows and reports. */
export interface OverridesListProps extends OverrideItemCallbacks {
  /** The rows, in the document's order: the stretches, then the pairs. */
  rows: readonly OverrideRow[]
}

/**
 * The list of `{Overrides}`, scrolled in the height the panel has, as `{Cities}`' and `{Territories}`' are (the dev,
 * 2026-12-07), or the sentence that says nothing is overridden.
 * @param props - the rows and the callbacks
 * @param props.rows
 * @returns the list
 */
export function OverridesList({ rows, ...callbacks }: OverridesListProps) {
  // Context
  const t = useTranslation(OVERRIDES_PANEL_MESSAGES)

  // Render
  if (rows.length === 0) return <p className="panel__hint">{t('empty')}</p>
  return (
    <ul className="override-list" aria-label={t('title')}>
      {rows.map((row, at) => (
        <OverrideItem
          key={`${row.kind}:${String(row.index)}`}
          row={row}
          number={at + 1}
          {...callbacks}
        />
      ))}
    </ul>
  )
}
