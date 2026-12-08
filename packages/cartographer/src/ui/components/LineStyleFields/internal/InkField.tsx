import { ColorField } from '@fubaritico/react/ColorField'
import { useState } from 'react'

import { useColourPickerWords } from '../../../hooks/useColourPickerWords'
import { useTranslation } from '../../../hooks/useTranslation'
import { inkToPicker, pickerToInk } from '../../../utils/borderInk'
import { LINE_STYLE_MESSAGES } from '../i18n'

import type { ColorValue } from '@fubaritico/behaviors'

/**
 * A border's ink (CARTO-665): the design system's colour field — a swatch, the hex, the picker in a popover — and
 * « automatic » (`nullable`) for the rule's. No « no colour »: a hidden border is the pattern *Masqué*.
 *
 * **The ink is laid when the change settles, never while dragging** (2026-12-08): `onChange` fires at pointer-move
 * rate, and each ink laid is a gesture — a history step, the borders derived again — so dragging over the Empire's
 * eastern border, Baltic to Istria, froze the picker. The field shows the colour being dragged; the map takes it on
 * release, in one undoable step (`onChangeComplete`, as the design system's README asks of anything expensive).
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

  // State
  // The colour being dragged, shown by the field until the change settles; `undefined` when nothing is dragged.
  const [dragged, setDragged] = useState<ColorValue | undefined>(undefined)

  // Handlers
  const handleChange = (value: ColorValue) => {
    setDragged(value)
  }
  const handleChangeComplete = (value: ColorValue) => {
    setDragged(undefined)
    // `allowNone` is not set, so the field never hands « no colour »; an object is a colour, `null` automatic.
    onInk(value === null || typeof value !== 'object' ? null : pickerToInk(value))
  }

  // Render
  return (
    <ColorField
      label={t('colour')}
      value={dragged === undefined ? inkToPicker(ink) : dragged}
      onChange={handleChange}
      onChangeComplete={handleChangeComplete}
      nullable
      density="compact"
      {...picker}
    />
  )
}
