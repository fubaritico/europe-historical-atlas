import { Input } from '@fubaritico/react/Input'

import { useTranslation } from '../../../hooks/useTranslation'
import { POLITY_FORM_MESSAGES } from '../i18n'
import { errorOf } from '../utils/errorOf'
import { textField } from '../utils/textField'

import type { PolityFieldsProps } from '../polityFieldsProps'

/**
 * The polity's two dates.
 * @param props - the form's props
 * @returns the dates, as a fragment
 */
export function ExistenceFields(props: PolityFieldsProps) {
  // Context
  const t = useTranslation(POLITY_FORM_MESSAGES)

  // Derived
  const { errors } = props

  // Render
  return (
    <>
      <Input
        label={t('existsFrom')}
        inputMode="numeric"
        {...textField('existsFrom', props)}
        {...errorOf(t, errors.existsFrom)}
      />
      <Input
        label={t('existsTo')}
        inputMode="numeric"
        placeholder={t('stillExists')}
        {...textField('existsTo', props)}
        {...errorOf(t, errors.existsTo)}
      />
    </>
  )
}
