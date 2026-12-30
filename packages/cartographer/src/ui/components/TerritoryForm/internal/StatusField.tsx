import { TERRITORY_MESSAGES } from '../../../../i18n/territory'
import { useTranslation } from '../../../hooks/useTranslation'
import { STATUSES } from '../../../utils/territoryDraft'
import { TERRITORY_FORM_MESSAGES } from '../i18n'

import { ChoiceField } from './ChoiceField'

/**
 * The status: a list of stored values, each named in the page's language, as the rank's is.
 * @param props - the status chosen, and the callback
 * @param props.status - the status chosen, or `null`
 * @param props.onSelect - reports a choice, `null` for none
 * @returns the field
 */
export function StatusField({
  status,
  onSelect,
}: {
  status: string | null
  onSelect: (status: string | null) => void
}) {
  // Context
  const t = useTranslation(TERRITORY_FORM_MESSAGES)
  const territory = useTranslation(TERRITORY_MESSAGES)

  // Derived
  const options = STATUSES.map((value) => ({
    value,
    label: territory('statusName', { status: value }),
  }))

  // Render
  return <ChoiceField label={t('status')} options={options} value={status} onSelect={onSelect} />
}
