import { formatLonLat } from '../../../../viewport/coordinateLabel'
import { useTranslation } from '../../../hooks/useTranslation'
import { CITIES_PANEL_MESSAGES } from '../i18n'
import { verdictText } from '../utils/verdictText'

import { CityChainSection } from './CityChainSection'
import { CityDetailSection } from './CityDetailSection'
import { CitySources } from './CitySources'
import { CityVerdictLine } from './CityVerdictLine'

import type { CityVerdict } from '../../../../canvas/cityVerdict'
import type { HolderSource } from '../../../../state/citiesSlice'
import type { LonLat } from '../../../../viewport/coordinateLabel'

/**
 * Where a city is, and who holds it — the body of its information box ({@link CityDialog}), as the dev's screen of
 * 2026-11-16 draws it: a heading per section — its coordinates, the holder by the sources, the sources numbered (each
 * work's title in italics), the person holding it as a bonus (CARTO-780), the territory on the map, the chain one
 * territory per line — then the verdict. **Its coordinates are written as
 * the status bar writes the pointer's** (CARTO-368): degrees and minutes, a hemisphere letter, never a minus sign. A
 * verdict to correct or to research is said in an alert (the dev, 2026-11-16).
 * @param props - the city's name, its position, its verdict and its sources
 * @param props.name - the city's name, which names the region
 * @param props.at - its position, longitude first
 * @param props.verdict - both answers and their comparison
 * @param props.sources - the sources that say who held it
 * @param props.person - the person holding it, a bonus (CARTO-780), or `null`
 * @returns the detail
 */
export function CityDetail({
  name,
  at,
  verdict,
  sources,
  person,
}: {
  name: string
  at: LonLat
  verdict: CityVerdict
  sources: readonly HolderSource[]
  person: string | null
}) {
  // Context
  const t = useTranslation(CITIES_PANEL_MESSAGES)

  // Derived
  const { onMap, bySources, kind, chain } = verdict
  const said = verdictText(verdict)

  // Render
  return (
    <section className="city-detail" aria-label={name} data-verdict={kind}>
      <CityDetailSection title={t('coordinatesTitle')}>
        <p>{formatLonLat(at)}</p>
      </CityDetailSection>
      <CityDetailSection title={t('bySourcesTitle')}>
        <p>{bySources === null ? t('notEntered') : bySources.name}</p>
      </CityDetailSection>
      {sources.length > 0 && (
        <CityDetailSection title={t('sourcesTitle')}>
          <CitySources sources={sources} />
        </CityDetailSection>
      )}
      {person !== null && (
        <CityDetailSection title={t('personTitle')}>
          <p>{person}</p>
        </CityDetailSection>
      )}
      <CityDetailSection title={t('onMapTitle')}>
        <p>{onMap === null ? t('noTerritory') : onMap.name}</p>
      </CityDetailSection>
      {chain !== null && chain.length > 0 && <CityChainSection readings={chain} />}
      {said !== null && (
        <CityVerdictLine
          kind={kind}
          text={t(said.key, { territory: said.territory, city: name, onMap: onMap?.name ?? '' })}
        />
      )}
    </section>
  )
}
