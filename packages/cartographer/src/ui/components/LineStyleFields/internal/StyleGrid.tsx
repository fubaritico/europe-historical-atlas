import { useTranslation } from '../../../hooks/useTranslation'
import { BORDER_MESSAGES } from '../../../i18n/border'
import { weightKey } from '../../../utils/borderInk'
import { LINE_STYLE_MESSAGES } from '../i18n'

import { OpacityField } from './OpacityField'
import { ReachChoice } from './ReachChoice'
import { StyleChoice } from './StyleChoice'

/** The patterns offered, the rule's first. */
const PATTERNS: readonly (string | null)[] = [null, 'solid', 'dotted', 'dashed', 'double', 'none']

/** The weights offered, the rule's first (`core`'s `BORDER_WEIGHTS`, CARTO-665). */
const WEIGHTS: readonly (number | null)[] = [null, 0.5, 1, 1.5, 2]

/**
 * The grid of labelled rows (the dev's mockup, 2026-12-08): « Épaisseur » and « Style » as lists, « Opacité » as the
 * {Layers} slider beside a number, « Visible » where the atlas lays it — everywhere, or close up only.
 * @param props - what is in force and the callbacks
 * @param props.hand - the pattern in force, `null` for the rule's or a mix
 * @param props.mixed - whether the stretch carries different patterns
 * @param props.weight - the weight in force, `null` for the rule's
 * @param props.opacity - the opacity in force, from `0` to `1`, `null` for the rule's
 * @param props.onHand - a pattern was chosen
 * @param props.onWeight - a weight was chosen
 * @param props.closeUpOnly - whether it is laid close up only, `null` at every level
 * @param props.onOpacity - an opacity was laid
 * @param props.onCloseUpOnly - where the atlas lays it was chosen
 * @returns the grid
 */
export function StyleGrid({
  hand,
  mixed,
  weight,
  opacity,
  closeUpOnly,
  onHand,
  onWeight,
  onOpacity,
  onCloseUpOnly,
}: {
  hand: string | null
  mixed: boolean
  weight: number | null
  opacity: number | null
  closeUpOnly: boolean | null
  onHand: (hand: string | null) => void
  onWeight: (weight: number | null) => void
  onOpacity: (opacity: number | null) => void
  onCloseUpOnly: (closeUpOnly: boolean | null) => void
}) {
  // Context
  const t = useTranslation(LINE_STYLE_MESSAGES)
  const border = useTranslation(BORDER_MESSAGES)

  // Render
  return (
    <div className="line-style__section line-style__grid">
      <StyleChoice
        label={t('weights')}
        options={WEIGHTS.map((value) => ({
          value,
          label: border('weightButton', { weight: weightKey(value) }),
        }))}
        value={weight}
        onChoose={onWeight}
      />
      <StyleChoice
        label={t('patterns')}
        options={PATTERNS.map((value) => ({
          value,
          label: border('handButton', { hand: value ?? 'auto' }),
        }))}
        value={hand}
        mixed={mixed}
        onChoose={onHand}
      />
      <OpacityField opacity={opacity} onOpacity={onOpacity} />
      <ReachChoice closeUpOnly={closeUpOnly} onCloseUpOnly={onCloseUpOnly} />
    </div>
  )
}
