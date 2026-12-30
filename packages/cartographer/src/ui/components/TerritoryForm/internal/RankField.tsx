import { TERRITORY_MESSAGES } from '../../../../i18n/territory'
import { useTranslation } from '../../../hooks/useTranslation'
import { TERRITORY_FORM_MESSAGES } from '../i18n'

import { ChoiceField } from './ChoiceField'

/**
 * The rank: a list of stored values, each named in the page's language (`territoryMessages`) — a value the form does not
 * know, read from a file, is shown as it is stored.
 * @param props - the ranks offered, the one chosen, and the callback
 * @param props.ranks - the ranks offered, as stored (`rankChoices`)
 * @param props.rank - the rank chosen, or `null`
 * @param props.onSelect - reports a choice, `null` for none
 * @returns the field
 */
export function RankField({
  ranks,
  rank,
  onSelect,
}: {
  ranks: readonly string[]
  rank: string | null
  onSelect: (rank: string | null) => void
}) {
  // Context
  const t = useTranslation(TERRITORY_FORM_MESSAGES)
  const territory = useTranslation(TERRITORY_MESSAGES)

  // Derived
  const options = ranks.map((value) => ({ value, label: territory('rankName', { rank: value }) }))

  // Render
  return <ChoiceField label={t('rank')} options={options} value={rank} onSelect={onSelect} />
}
