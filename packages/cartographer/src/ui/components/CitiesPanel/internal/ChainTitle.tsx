import { useTranslation } from '../../../hooks/useTranslation'
import { CITIES_PANEL_MESSAGES } from '../i18n'

import type { ContentChainStep } from '@europe-historical-atlas/core/data/contentFormat'

/**
 * One territory of a city's chain on its line (the dev, 2026-11-17; territories since CARTO-780): an arrow when it
 * climbs from the line above, the territory's name, and, on a reading's last territory, how the reading ends. A person
 * is a bonus of the city's sheet, never a step of its chain.
 * @param props - the territory and its place in the chain
 * @param props.step - the territory, as the export names it
 * @param props.arrow - whether it climbs from the line above
 * @param props.end - how the reading ends, already worded, on its last territory; `null` on the others
 * @returns the line's content
 */
export function ChainTitle({
  step,
  arrow,
  end,
}: {
  step: ContentChainStep
  arrow: boolean
  end: string | null
}) {
  // Context
  const t = useTranslation(CITIES_PANEL_MESSAGES)

  // Render
  return (
    <>
      {arrow && <span className="city-detail__arrow">→ </span>}
      {step.name}
      {end !== null && t('chainEnd', { end })}
    </>
  )
}
