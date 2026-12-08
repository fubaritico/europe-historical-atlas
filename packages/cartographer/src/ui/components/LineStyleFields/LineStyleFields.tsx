import { InkField } from './internal/InkField'
import { StyleActions } from './internal/StyleActions'
import { StyleGrid } from './internal/StyleGrid'

import type { CopiedLineStyle } from '../../../state/toolSlice'

/**
 * The fields that dress a line — its colour, its weight, its pattern, its opacity, and the copy and paste of the whole
 * style — shared by `{Line}` and the edit dialogue of `{Overrides}` (CARTO-665).
 *
 * **Laid out as the dev's mockup of 2026-12-08** (« reportable aussi dans la modale »): the colour on a row of its own —
 * the swatch, the hex and the field's own copy and paste of the colour —, a rule, then a grid of labelled rows — the
 * weight and the pattern as lists, the opacity as the {Layers} slider beside a number —, a rule, and « Actions » with
 * the copy and paste of the whole style on the right.
 */

/** What the fields show and report. */
export interface LineStyleFieldsProps {
  /** The pattern in force, `null` for the rule's or a mix. */
  hand: string | null
  /** Whether the stretch carries different patterns — then none reads as chosen. */
  mixed: boolean
  /** The ink in force, `#rrggbb`, `null` for the rule's. */
  color: string | null
  /** The weight in force, `null` for the rule's. */
  weight: number | null
  /** The opacity in force, from `0` to `1`, `null` for the rule's (2026-12-08). */
  opacity: number | null
  /** Whether the atlas lays it close up only, `null` at every level (2026-12-08). */
  closeUpOnly: boolean | null
  /** A pattern was chosen, `null` for the rule's. */
  onHand: (hand: string | null) => void
  /** An ink was laid, `null` for the rule's. */
  onColor: (color: string | null) => void
  /** A weight was chosen, `null` for the rule's. */
  onWeight: (weight: number | null) => void
  /** An opacity was laid, `null` for the rule's. */
  onOpacity: (opacity: number | null) => void
  /** Where the atlas lays it was chosen, `null` at every level. */
  onCloseUpOnly: (closeUpOnly: boolean | null) => void
  /** The style kept to paste, or `null`. */
  copied: CopiedLineStyle | null
  /** Keep the style in force, to paste it elsewhere. */
  onCopy: (style: CopiedLineStyle) => void
  /** Lay a kept style, as one step. */
  onStyle: (style: CopiedLineStyle) => void
}

/**
 * Render the fields.
 * @param props - what is in force, and the callbacks (each described on {@link LineStyleFieldsProps})
 * @param props.hand - the pattern in force
 * @param props.mixed - whether the stretch carries different patterns
 * @param props.color - the ink in force
 * @param props.weight - the weight in force
 * @param props.opacity - the opacity in force
 * @param props.onHand - a pattern was chosen
 * @param props.onColor - an ink was laid
 * @param props.onWeight - a weight was chosen
 * @param props.onOpacity - an opacity was laid
 * @param props.closeUpOnly - whether it is laid close up only
 * @param props.onCloseUpOnly - where the atlas lays it was chosen
 * @param props.copied - the style kept to paste
 * @param props.onCopy - keep the style in force
 * @param props.onStyle - lay a kept style
 * @returns the fields
 */
export function LineStyleFields({
  hand,
  mixed,
  color,
  weight,
  opacity,
  closeUpOnly,
  onHand,
  onColor,
  onWeight,
  onOpacity,
  onCloseUpOnly,
  copied,
  onCopy,
  onStyle,
}: LineStyleFieldsProps) {
  // Render
  return (
    <>
      <div className="line-style__section">
        <InkField ink={color} onInk={onColor} />
      </div>
      <StyleGrid
        hand={hand}
        mixed={mixed}
        weight={weight}
        opacity={opacity}
        closeUpOnly={closeUpOnly}
        onHand={onHand}
        onWeight={onWeight}
        onOpacity={onOpacity}
        onCloseUpOnly={onCloseUpOnly}
      />
      <StyleActions
        style={{ hand: mixed ? null : hand, color, weight, opacity, closeUpOnly }}
        copied={copied}
        onCopy={onCopy}
        onStyle={onStyle}
      />
    </>
  )
}
