import { Input } from '@fubaritico/react/Input'

import { shortNameOf } from '@europe-historical-atlas/core/data/shortName'

import { autofocusOnOpen } from '../../../hooks/autofocusOnOpen'
import { useTranslation } from '../../../hooks/useTranslation'
import { TERRITORY_FORM_MESSAGES } from '../i18n'
import { errorOf } from '../utils/errorOf'
import { textField } from '../utils/textField'

import type { TerritoryFieldsProps } from '../territoryFieldsProps'

/**
 * The territory's names, one a language, each with the short one the map writes where it does not fit (CARTO-307,
 * CARTO-840) — as the CMS's page has them, under the same words (CARTO-843). Left empty, a short name shows greyed the
 * last fallback, the name without its title: the CMS's own short name passes before it.
 * @param props - the form's props: the draft and its errors read, `onField` called
 * @returns the four fields, as a fragment
 */
export function NameFields(props: TerritoryFieldsProps) {
  // Context
  const t = useTranslation(TERRITORY_FORM_MESSAGES)

  // Derived
  const { name, nameEn, forceShortName } = props.draft
  const forced = forceShortName ? { forceShortName: true as const } : {}

  // Render
  return (
    <>
      <Input
        label={t('name')}
        ref={autofocusOnOpen}
        {...textField('name', props)}
        {...errorOf(t, props.errors.name)}
      />
      <Input
        label={t('shortName')}
        placeholder={shortNameOf({ name, ...forced })}
        message={t('shortNameHint')}
        {...textField('shortName', props)}
      />
      <Input label={t('nameEn')} message={t('nameEnHint')} {...textField('nameEn', props)} />
      <Input
        label={t('shortNameEn')}
        placeholder={shortNameOf({ name: nameEn, ...forced })}
        message={t('shortNameEnHint')}
        {...textField('shortNameEn', props)}
      />
    </>
  )
}
