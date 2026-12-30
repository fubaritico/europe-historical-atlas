import { Dropdown } from '@fubaritico/react/Dropdown'

import { useTranslation } from '../../../hooks/useTranslation'
import { TERRITORY_FORM_MESSAGES } from '../i18n'

import type { DraftOption } from '../../../utils/territoryDraft'

/** The value standing for "none" in a list — the design system's Dropdown selects strings only. */
const NONE = ''

/**
 * A list laid out like a field: the label left, the choice right, "none" first.
 * @param props - the label, the choices, the one chosen and the callback
 * @param props.label - the field's name, shown on the left and naming the list for assistive tech
 * @param props.options - the choices offered after "none", as value and label
 * @param props.value - the value chosen, or `null` for "none"
 * @param props.noneLabel - what the choice of no value says, « none » when not given
 * @param props.onSelect - reports the value chosen, `null` when "none" is picked
 * @returns the label and its dropdown
 */
export function ChoiceField({
  label,
  options,
  value,
  noneLabel,
  onSelect,
}: {
  label: string
  options: readonly DraftOption[]
  value: string | null
  noneLabel?: string
  onSelect: (value: string | null) => void
}) {
  // Context
  const t = useTranslation(TERRITORY_FORM_MESSAGES)

  // Handlers
  const handleSelect = (selected: string) => {
    onSelect(selected === NONE ? null : selected)
  }

  // Render
  return (
    <div className="ui-field">
      {/* Visual only: the trigger carries the same name as its `aria-label`. */}
      <span className="ui-field__label" aria-hidden="true">
        {label}
      </span>
      <Dropdown
        aria-label={label}
        selectedValue={value ?? NONE}
        onSelect={handleSelect}
        options={[{ value: NONE, label: noneLabel ?? t('none') }, ...options]}
      />
    </div>
  )
}
