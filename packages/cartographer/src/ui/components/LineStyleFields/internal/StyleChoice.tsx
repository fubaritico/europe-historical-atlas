import { Dropdown } from '@fubaritico/react/Dropdown'

/** The value an option stands for when it gives the field back to the rule — the Dropdown keys options by string. */
const AUTO = 'auto'

/**
 * One row of the style's grid — its label on the left, the design system's list on the right (the dev's mockup of
 * 2026-12-08: « Épaisseur — Normal », « Style — Tirets »).
 * @param props - the label, the options and the choice in force
 * @param props.label - the row's label, also the list's accessible name
 * @param props.options - each choice: its value, `null` for the rule's, and its name
 * @param props.value - the choice in force, `null` for the rule's
 * @param props.mixed - whether the stretch carries different choices — then none reads as chosen
 * @param props.onChoose - a choice was made, `null` for the rule's
 * @returns the row
 */
export function StyleChoice<T extends string | number>({
  label,
  options,
  value,
  mixed = false,
  onChoose,
}: {
  label: string
  options: readonly { value: T | null; label: string }[]
  value: T | null
  mixed?: boolean
  onChoose: (value: T | null) => void
}) {
  // Handlers
  const keyOf = (option: T | null): string => (option === null ? AUTO : String(option))

  const handleSelect = (selected: string) => {
    const option = options.find((each) => keyOf(each.value) === selected)
    if (option !== undefined) onChoose(option.value)
  }

  // Render
  return (
    <>
      {/* Visual only: the list carries the same name as its `aria-label`. */}
      <span className="line-style__label" aria-hidden="true">
        {label}
      </span>
      <Dropdown
        aria-label={label}
        selectedValue={mixed ? '' : keyOf(value)}
        onSelect={handleSelect}
        options={options.map((option) => ({ value: keyOf(option.value), label: option.label }))}
      />
    </>
  )
}
