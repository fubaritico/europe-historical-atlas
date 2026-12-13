import { Slider } from '@fubaritico/react/Slider'

import { useSliderGesture } from '../../hooks/useSliderGesture'
import { NumberField } from '../NumberField'

/** What a slider with its number shows and does. */
export interface SliderFieldProps {
  /** The name shown at the left, and the accessible name of both the slider and the number. */
  label: string
  /** The value in force. */
  value: number
  /** The lowest value. */
  min: number
  /** The highest value. */
  max: number
  /** The unit shown after the number (`%`), or none. */
  unit?: string
  /** The value changed: show it now, record nothing; `false` when it was refused. */
  onLive: (value: number) => boolean
  /** Whether the row is out of use. */
  disabled?: boolean
  /** The gesture ended: record it, once. */
  onSettle: () => void
}

/**
 * A row of the transformation panels (the dev's mockup, 2026-12-11): the name, a slider and its number with its unit. The slider
 * keeps the feel it has always had; the number is the reusable {@link NumberField}. **Both show at once and record once**:
 * a slider's gesture ends when it is let go, a number's when it settles — and a gesture whose every value was refused records
 * nothing.
 * @param props - the value, its bounds, its name and what it does
 * @param props.label - the row's name
 * @param props.value - the value in force
 * @param props.min - the lowest value
 * @param props.max - the highest value
 * @param props.unit - the unit shown after the number
 * @param props.onLive - the value changed
 * @param props.onSettle - the gesture ended
 * @param props.disabled - whether the row is out of use
 * @returns the row
 */
export function SliderField({
  label,
  value,
  min,
  max,
  unit,
  onLive,
  onSettle,
  disabled = false,
}: SliderFieldProps) {
  // Handlers
  const gesture = useSliderGesture(onLive, onSettle)
  // A number typed is one gesture: shown, then recorded — unless it was refused, which the field undoes.
  const handleTyped = (typed: number): boolean => {
    if (!onLive(typed)) return false
    onSettle()
    return true
  }

  // Render
  return (
    <div className="slider-field">
      <span className="slider-field__label" title={label}>
        {label}
      </span>
      <Slider
        aria-label={label}
        min={min}
        max={max}
        value={value}
        onChange={gesture.onMove}
        onChangeComplete={gesture.onEnd}
        size="sm"
        disabled={disabled}
      />
      <NumberField
        value={value}
        min={min}
        max={max}
        label={label}
        {...(unit === undefined ? {} : { unit })}
        onLive={onLive}
        onSettle={handleTyped}
        disabled={disabled}
      />
    </div>
  )
}
