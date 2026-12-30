import { TERRITORY_MESSAGES } from '../../../../i18n/territory'
import { useTranslation } from '../../../hooks/useTranslation'
import { TERRITORY_LIST_MESSAGES } from '../i18n'

import type { TerritoryRow } from '../../../utils/territoryRows'

/**
 * A row's right end: the *"no territory"* chip, the rank and the dates — `design/01`'s row.
 * @param props - the row
 * @param props.row - the territory's row
 * @returns the tags
 */
export function TerritoryTags({ row }: { row: TerritoryRow }) {
  // Context
  const t = useTranslation(TERRITORY_LIST_MESSAGES)
  const territory = useTranslation(TERRITORY_MESSAGES)

  // Render
  return (
    <span className="territory-row__tags">
      {row.hasGround ? null : <span className="territory-row__chip">{t('noGround')}</span>}
      <span>{row.rank === '' ? '' : territory('rankName', { rank: row.rank })}</span>
      <span className="territory-row__dates">{row.dates}</span>
    </span>
  )
}
