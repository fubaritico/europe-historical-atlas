import { useTranslation } from '../../../hooks/useTranslation'
import { TERRITORY_LIST_MESSAGES } from '../i18n'

/**
 * The list's subhead — `design/01`'s *"Drawn at 1100"* and the count; while a filter is typed, how many answer it out
 * of all (« 3 sur 56 », CARTO-360).
 * @param props - the year, how many territories it holds and how many answer the filter
 * @param props.year - the year being drawn
 * @param props.count - how many territories answer the filter — all of them when none is typed
 * @param props.total - how many territories the year holds
 * @returns the subhead
 */
export function TerritoriesSubhead({
  year,
  count,
  total,
}: {
  year: number
  count: number
  total: number
}) {
  // Context
  const t = useTranslation(TERRITORY_LIST_MESSAGES)

  // Render
  return (
    <div className="territories__subhead">
      <span>{t('drawnAt', { year: String(year) })}</span>
      <span className="territories__count">
        {count === total ? total : t('countOf', { found: String(count), total: String(total) })}
      </span>
    </div>
  )
}
