import { useTranslation } from '../../../hooks/useTranslation'
import { BORDER_MESSAGES } from '../../../i18n/border'
import { weightKey } from '../../../utils/borderInk'
import { LINE_STYLE_MESSAGES } from '../i18n'

import { WeightButton } from './WeightButton'

/** The weights offered (CARTO-665): *Auto*, then thin, normal, heavy, very heavy — multipliers of the rule's width. */
const WEIGHTS: readonly (number | null)[] = [null, 0.5, 1, 1.5, 2]

/**
 * The row of weights (CARTO-665).
 * @param props - the weight in force and the callback
 * @param props.weight - the weight in force, `null` for the rule's
 * @param props.onWeight - a weight was chosen, `null` for *Auto*
 * @returns the row
 */
export function WeightRow({
  weight,
  onWeight,
}: {
  weight: number | null
  onWeight: (weight: number | null) => void
}) {
  // Context
  const t = useTranslation(LINE_STYLE_MESSAGES)
  const border = useTranslation(BORDER_MESSAGES)

  // Render
  return (
    <div className="line-panel__patterns" role="group" aria-label={t('weights')}>
      {WEIGHTS.map((value) => (
        <WeightButton
          key={weightKey(value)}
          weight={value}
          label={border('weightButton', { weight: weightKey(value) })}
          chosen={weight === value}
          onWeight={onWeight}
        />
      ))}
    </div>
  )
}
