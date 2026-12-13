import { Input } from '@fubaritico/react/Input'

import { useNumberDraft } from './hooks/useNumberDraft'

/** What a number field shows and does. */
export interface NumberFieldProps {
  /** The value in force. */
  value: number
  /** The lowest value. */
  min: number
  /** The highest value. */
  max: number
  /** The field's accessible name. */
  label: string
  /** The unit shown after the number (`px`, `%`, `degree`), or none. */
  unit?: string
  /** What an arrow adds — one by default. ‹shift› adds {@link NumberFieldProps.bigStep}. */
  step?: number
  /** What ‹shift› + an arrow adds — ten by default, as in Illustrator. */
  bigStep?: number
  /** How many decimals it shows at most — none by default. */
  decimals?: number
  /** A number was typed or stepped: show it now, record nothing. */
  onLive: (value: number) => void
  /** The typing settled: record it, once; `false` when it was refused, and the value the typing started from is put back. */
  onSettle: (value: number) => boolean
  /** Whether the field is out of use. */
  disabled?: boolean
}

/**
 * A number the author may type, step with the arrows (one, ten with ‹shift›) and read in its unit — the field of every
 * transformation panel (the dev's mockup of 2026-12-11: « les champs fonctionnent comme dans Illustrator, flèche haut bas
 * pour augmenter d'un px, presser shift de 10 en 10 »). It shows at once what is typed and records at ‹enter› or when it loses
 * the focus.
 * @param props - the value, its bounds, its name and what it does
 * @param props.value - the value in force
 * @param props.min - the lowest value
 * @param props.max - the highest value
 * @param props.label - the field's accessible name
 * @param props.unit - the unit shown after the number
 * @param props.step - what an arrow adds
 * @param props.bigStep - what ‹shift› + an arrow adds
 * @param props.decimals - how many decimals it shows at most
 * @param props.onLive - a number was typed or stepped
 * @param props.onSettle - the typing settled
 * @param props.disabled - whether the field is out of use
 * @returns the field and its unit
 */
export function NumberField({
  value,
  min,
  max,
  label,
  unit,
  step = 1,
  bigStep = 10,
  decimals = 0,
  onLive,
  onSettle,
  disabled = false,
}: NumberFieldProps) {
  // State
  const draft = useNumberDraft(
    value,
    { min, max, steps: { small: step, big: bigStep }, decimals },
    { onLive, onSettle }
  )

  // Render
  return (
    <span className="number-field">
      <Input
        className="number-field__input"
        size="sm"
        type="number"
        inputMode="decimal"
        min={min}
        max={max}
        step="any"
        aria-label={label}
        value={draft.shown}
        onChange={draft.onType}
        onBlur={draft.onBlur}
        onKeyDown={draft.onKey}
        disabled={disabled}
      />
      {unit !== undefined && (
        <span className="number-field__unit" aria-hidden="true">
          {unit}
        </span>
      )}
    </span>
  )
}
