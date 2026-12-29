import { POLITY_MESSAGES } from '../../../../i18n/polity'
import { useTranslation } from '../../../hooks/useTranslation'
import { POLITY_LIST_MESSAGES } from '../i18n'

import type { PolityRow } from '../../../utils/polityRows'

/**
 * A row's right end: the *"no territory"* chip, the rank and the dates — `design/01`'s row.
 * @param props - the row
 * @param props.row - the polity's row
 * @returns the tags
 */
export function PolityTags({ row }: { row: PolityRow }) {
  // Context
  const t = useTranslation(POLITY_LIST_MESSAGES)
  const polity = useTranslation(POLITY_MESSAGES)

  // Render
  return (
    <span className="polity-row__tags">
      {row.hasTerritory ? null : <span className="polity-row__chip">{t('noTerritory')}</span>}
      <span>{row.rank === '' ? '' : polity('rankName', { rank: row.rank })}</span>
      <span className="polity-row__dates">{row.dates}</span>
    </span>
  )
}
