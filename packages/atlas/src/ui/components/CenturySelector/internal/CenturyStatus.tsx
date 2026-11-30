import { centuryOfYear } from '@europe-historical-atlas/core/time/century'

import { useTranslation } from '../../../hooks/useTranslation'
import { CENTURY_SELECTOR_MESSAGES } from '../i18n'

/** What the announcement needs. */
export interface CenturyStatusProps {
  /** The year on the map now — the announcement follows it once the map is drawn. */
  shownYear: number
  /** The year asked while a map loads, `null` when none loads. */
  loadingYear: number | null
}

/**
 * What a screen reader hears of the century: « XIIᵉ siècle, chargement de la carte de 1200 » while a map loads (review
 * A11Y-001 of 2026-11-30: the loading bar is mounted already filled, so nothing said it), then « XIIᵉ siècle, carte de
 * 1200 » once the map is drawn — a map that fails to load gives back the century still shown, never one it did not show
 * (review A11Y-001 of 2026-11-28). Always in the page, only its words change: a region mounted with its text is often
 * not read. Hidden on screen, the name and the loading bar already say it there.
 * @param props - the year shown and the year loading
 * @param props.shownYear - the year on the map now
 * @param props.loadingYear - the year asked while a map loads, `null` when none loads
 * @returns the live region
 */
export function CenturyStatus({ shownYear, loadingYear }: CenturyStatusProps) {
  // Context
  const t = useTranslation(CENTURY_SELECTOR_MESSAGES)

  // Derived
  const year = loadingYear ?? shownYear
  const century = t('century', { century: centuryOfYear(year) })

  // Render
  return (
    <span role="status" className="atlas-visually-hidden">
      {loadingYear === null
        ? t('withMap', { century, year: String(shownYear) })
        : t('loading', { century, year: String(loadingYear) })}
    </span>
  )
}
