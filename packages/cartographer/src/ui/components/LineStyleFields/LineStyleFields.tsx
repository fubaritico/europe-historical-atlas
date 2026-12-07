import { useTranslation } from '../../hooks/useTranslation'
import { BORDER_MESSAGES } from '../../i18n/border'
import { StyleClipboard } from '../StyleClipboard'

import { LINE_STYLE_MESSAGES } from './i18n'
import { InkField } from './internal/InkField'
import { PatternButton } from './internal/PatternButton'
import { WeightRow } from './internal/WeightRow'

import type { CopiedLineStyle } from '../../../state/toolSlice'

/** The patterns offered: *Auto* first (the rule's), then the hands `s13` names. */
const PATTERNS: readonly (string | null)[] = [null, 'solid', 'dotted', 'dashed', 'double', 'none']

/** What {@link LineStyleFields} shows and reports. */
export interface LineStyleFieldsProps {
  /** The pattern in force, `null` for the rule's. */
  hand: string | null
  /** Whether what is dressed carries different patterns — then none reads as chosen. */
  mixed: boolean
  /** The ink in force, `#rrggbb`, `null` for the rule's. */
  color: string | null
  /** The weight in force, a multiplier, `null` for the rule's. */
  weight: number | null
  /** A pattern was chosen, `null` for *Auto*. */
  onHand: (hand: string | null) => void
  /** An ink was chosen, `null` for *automatic*. */
  onColor: (color: string | null) => void
  /** A weight was chosen, `null` for *Auto*. */
  onWeight: (weight: number | null) => void
  /** The style copied, `null` while none is — what paste lays. */
  copied: CopiedLineStyle | null
  /** Copy was pressed: keep the style in force. */
  onCopy: (style: CopiedLineStyle) => void
  /** Paste was pressed: lay the style copied, in one step. */
  onStyle: (style: CopiedLineStyle) => void
}

/**
 * The style of a line — its pattern, its ink, its weight (`s13`; CARTO-665): the fields `{Line}` shows under its
 * scope, and `{Overrides}`' edit dialog shows for one override (the dev, 2026-12-07: *"une modal, qui a le même contenu
 * que le panneau style"*). One component, so the two never drift apart; copy and paste carry a style from one line to
 * another (the dev, same day).
 * @param props - what is in force and the callbacks
 * @param props.hand - the pattern in force, `null` for the rule's
 * @param props.mixed - whether what is dressed carries different patterns — then none reads as chosen
 * @param props.color - the ink in force, `#rrggbb`, `null` for the rule's
 * @param props.weight - the weight in force, a multiplier, `null` for the rule's
 * @param props.onHand - a pattern was chosen, `null` for *Auto*
 * @param props.onColor - an ink was chosen, `null` for *automatic*
 * @param props.onWeight - a weight was chosen, `null` for *Auto*
 * @param props.copied - the style copied, `null` while none is — what paste lays
 * @param props.onCopy - copy was pressed: keep the style in force
 * @param props.onStyle - paste was pressed: lay the style copied, in one step
 * @returns the fields
 */
export function LineStyleFields({
  hand,
  mixed,
  color,
  weight,
  onHand,
  onColor,
  onWeight,
  copied,
  onCopy,
  onStyle,
}: LineStyleFieldsProps) {
  // Context
  const t = useTranslation(LINE_STYLE_MESSAGES)
  const border = useTranslation(BORDER_MESSAGES)

  // Handlers
  const handleCopy = () => {
    // A pattern mixed over the stretch is copied as the rule's: there is no one pattern to carry.
    onCopy({ hand: mixed ? null : hand, color, weight })
  }
  const handlePaste = () => {
    if (copied !== null) onStyle(copied)
  }

  // Render
  return (
    <>
      <div className="line-panel__clipboard">
        <StyleClipboard
          copyLabel={t('copy')}
          pasteLabel={t('paste')}
          nothingToPaste={t('nothingToPaste')}
          canPaste={copied !== null}
          onCopy={handleCopy}
          onPaste={handlePaste}
        />
      </div>
      <div className="line-panel__patterns" role="group" aria-label={t('patterns')}>
        {PATTERNS.map((pattern) => (
          <PatternButton
            key={pattern ?? 'auto'}
            pattern={{ hand: pattern, label: border('handButton', { hand: pattern ?? 'auto' }) }}
            chosen={!mixed && hand === pattern}
            onHand={onHand}
          />
        ))}
      </div>
      <InkField ink={color} onInk={onColor} />
      <WeightRow weight={weight} onWeight={onWeight} />
    </>
  )
}
