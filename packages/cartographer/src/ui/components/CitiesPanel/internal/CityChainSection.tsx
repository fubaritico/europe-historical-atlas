import { useTranslation } from '../../../hooks/useTranslation'
import { CITIES_PANEL_MESSAGES } from '../i18n'

import { CityChain } from './CityChain'
import { CityDetailSection } from './CityDetailSection'

import type { ContentChainReading } from '@europe-historical-atlas/core/data/contentFormat'

/**
 * A city's chain of territories in its information box, under its heading — which says how many readings the sources
 * give when they diverge.
 * @param props - the readings
 * @param props.readings - the chain's readings, at least one
 * @returns the section
 */
export function CityChainSection({ readings }: { readings: readonly ContentChainReading[] }) {
  // Context
  const t = useTranslation(CITIES_PANEL_MESSAGES)

  // Render
  return (
    <CityDetailSection
      title={
        readings.length > 1 ? t('chainTitleReadings', { count: readings.length }) : t('chainTitle')
      }
    >
      <CityChain readings={readings} />
    </CityDetailSection>
  )
}
