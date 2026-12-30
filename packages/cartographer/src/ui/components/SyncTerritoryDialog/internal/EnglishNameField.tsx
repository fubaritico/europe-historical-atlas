import { Input } from '@fubaritico/react/Input'

import { useTranslation } from '../../../hooks/useTranslation'
import { SYNC_TERRITORY_MESSAGES } from '../../../i18n/syncTerritory'
import { TERRITORY_FORM_MESSAGES } from '../../TerritoryForm'

import type { ChangeEvent } from 'react'

/**
 * The English name the CMS requires of a record it is to create, typed where neither the map nor Wikidata gives one
 * (CARTO-794).
 * @param props - the name and where it goes
 * @param props.value - the name, as typed
 * @param props.onChange - called with its new value
 * @returns the field
 */
export function EnglishNameField({
  value,
  onChange,
}: {
  value: string
  onChange: (value: string) => void
}) {
  // Context
  const t = useTranslation(SYNC_TERRITORY_MESSAGES)
  const form = useTranslation(TERRITORY_FORM_MESSAGES)

  // Handlers
  const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
    onChange(event.target.value)
  }

  // Render
  return (
    <Input label={form('nameEn')} message={t('nameEnHelp')} value={value} onChange={handleChange} />
  )
}
