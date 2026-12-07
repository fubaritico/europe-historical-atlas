import { ColorField } from '@fubaritico/react/ColorField'

import { useColourPickerWords } from '../../../hooks/useColourPickerWords'
import { useTranslation } from '../../../hooks/useTranslation'
import { inkToPicker, pickerToInk } from '../../../utils/borderInk'
import { LINE_STYLE_MESSAGES } from '../i18n'

import type { ColorValue } from '@fubaritico/behaviors'

/**
 * A border's ink (CARTO-665): the design system's colour field — a swatch, the hex, the picker in a popover — and
 * « automatic » (`nullable`) for the rule's. No « no colour »: a hidden border is the pattern *Masqué*.
 * @param props - the ink and the callback
 * @param props.ink - the ink in force, `#rrggbb`, or `null` for the rule's
 * @param props.onInk - an ink was picked, `null` for automatic
 * @returns the field
 */
export function InkField({
  ink,
  onInk,
}: {
  ink: string | null
  onInk: (ink: string | null) => void
}) {
  // Context
  const t = useTranslation(LINE_STYLE_MESSAGES)
  const picker = useColourPickerWords()

  // Handlers
  const handleChange = (value: ColorValue) => {
    // `allowNone` is not set, so the field never hands « no colour »; an object is a colour, `null` automatic.
    onInk(value === null || typeof value !== 'object' ? null : pickerToInk(value))
  }

  // Render
  return (
    <ColorField
      label={t('colour')}
      value={inkToPicker(ink)}
      onChange={handleChange}
      nullable
      density="compact"
      {...picker}
    />
  )
}
