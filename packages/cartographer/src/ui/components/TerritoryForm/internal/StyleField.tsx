import { defaultStyleOf } from '@europe-historical-atlas/core/data/tribes'
import { TERRITORY_STYLES } from '@europe-historical-atlas/core/data/yearFormat'

import { TERRITORY_MESSAGES } from '../../../../i18n/territory'
import { useTranslation } from '../../../hooks/useTranslation'
import { TERRITORY_FORM_MESSAGES } from '../i18n'

import { ChoiceField } from './ChoiceField'

/**
 * How the map draws the territory (CARTO-841, the dev, 2026-12-30: the rank says what it is, the style how it is drawn).
 * « Automatique » comes first and names the style its rank gives.
 * @param props - the rank, the style chosen and the callback
 * @param props.rank - the rank chosen, or `null`
 * @param props.style - the style chosen, or `null` for « Automatique »
 * @param props.onSelect - reports the style, `null` for « Automatique »
 * @returns the field
 */
export function StyleField({
  rank,
  style,
  onSelect,
}: {
  rank: string | null
  style: string | null
  onSelect: (style: string | null) => void
}) {
  // Context
  const t = useTranslation(TERRITORY_FORM_MESSAGES)
  const territory = useTranslation(TERRITORY_MESSAGES)

  // Derived
  const options = TERRITORY_STYLES.map((value) => ({
    value,
    label: territory('styleName', { style: value }),
  }))
  const automatic = t('automaticStyle', {
    style: territory('styleName', { style: defaultStyleOf(rank) }),
  })

  // Render
  return (
    <ChoiceField
      label={t('style')}
      options={options}
      value={style}
      noneLabel={automatic}
      onSelect={onSelect}
    />
  )
}
