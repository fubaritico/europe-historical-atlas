import { useTranslation } from '../../../hooks/useTranslation'
import { BORDER_MESSAGES } from '../../../i18n/border'
import { LineStyleFields } from '../../LineStyleFields'
import { LINE_PANEL_MESSAGES } from '../i18n'

import { ScopeButton } from './ScopeButton'

import type { CopiedLineStyle } from '../../../../state/toolSlice'
import type { LineScope } from '../lineScope'

/** What the panel shows and reports. */
export interface LineViewProps {
  /** How many segments are selected — none shows the hint. */
  segments: number
  /** Whom the stretch separates, already named — *"Royaume de France – Royaume de Bourgogne"*. */
  between: string
  /** Whether the whole border is on offer: the stretch runs against one neighbour only. */
  canDressBorder: boolean
  /** The current hand of the scope chosen, `null` for the rule. */
  hand: string | null
  /** Whether the stretch carries different hands — no pattern then reads as chosen. */
  mixed: boolean
  /** The scope chosen. */
  scope: LineScope
  /** The scope was changed. */
  onScope: (scope: LineScope) => void
  /** A pattern was chosen — `null` for *Auto*. */
  onHand: (hand: string | null) => void
  /** The ink in force for the scope chosen, `null` for the rule's or a stretch of mixed inks (CARTO-665). */
  color: string | null
  /** The weight in force for the scope chosen, `null` for the rule's or a stretch of mixed weights (CARTO-665). */
  weight: number | null
  /** An ink was picked — `null` for automatic. */
  onColor: (color: string | null) => void
  /** A weight was chosen — `null` for *Auto*. */
  onWeight: (weight: number | null) => void
  /** The style copied, `null` while none is. */
  copied: CopiedLineStyle | null
  /** Copy was pressed: keep the style in force. */
  onCopy: (style: CopiedLineStyle) => void
  /** Paste was pressed: lay the style copied. */
  onStyle: (style: CopiedLineStyle) => void
}

/**
 * The panel's view.
 * @param props - what is selected, in force and copied, and the callbacks
 * @param props.segments - how many segments are selected — none shows the hint
 * @param props.between - whom the stretch separates, already named — *"Royaume de France – Royaume de Bourgogne"*
 * @param props.canDressBorder - whether the whole border is on offer: the stretch runs against one neighbour only
 * @param props.hand - the current hand of the scope chosen, `null` for the rule
 * @param props.mixed - whether the stretch carries different hands — no pattern then reads as chosen
 * @param props.scope - the scope chosen
 * @param props.onScope - the scope was changed
 * @param props.onHand - a pattern was chosen — `null` for *Auto*
 * @param props.color - the ink in force for the scope chosen, `null` for the rule's or a stretch of mixed inks (CARTO-665)
 * @param props.weight - the weight in force for the scope chosen, `null` for the rule's or a stretch of mixed weights (CARTO-665)
 * @param props.onColor - an ink was picked — `null` for automatic
 * @param props.onWeight - a weight was chosen — `null` for *Auto*
 * @param props.copied - the style copied, `null` while none is
 * @param props.onCopy - copy was pressed: keep the style in force
 * @param props.onStyle - paste was pressed: lay the style copied
 * @returns the panel's body
 */
export function LineView({
  segments,
  between,
  canDressBorder,
  hand,
  mixed,
  scope,
  onScope,
  onHand,
  color,
  weight,
  onColor,
  onWeight,
  copied,
  onCopy,
  onStyle,
}: LineViewProps) {
  // Context
  const t = useTranslation(LINE_PANEL_MESSAGES)
  const border = useTranslation(BORDER_MESSAGES)

  // Render
  if (segments === 0) return <p className="panel__hint">{t('hint')}</p>
  return (
    <>
      <p className="line-panel__what">{border('stretch', { count: segments, between })}</p>
      <div className="line-panel__scope" role="radiogroup" aria-label={t('scope')}>
        {(['stretch', 'border'] as const).map((value) => (
          <ScopeButton
            key={value}
            value={value}
            scope={scope}
            canDressBorder={canDressBorder}
            onScope={onScope}
          />
        ))}
      </div>
      <LineStyleFields
        hand={hand}
        mixed={mixed}
        color={color}
        weight={weight}
        onHand={onHand}
        onColor={onColor}
        onWeight={onWeight}
        copied={copied}
        onCopy={onCopy}
        onStyle={onStyle}
      />
    </>
  )
}
