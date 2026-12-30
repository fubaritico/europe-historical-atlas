import { BORDER_MESSAGES } from '../i18n/border'
import { weightKey } from '../utils/borderInk'

import { useTranslation } from './useTranslation'

import type { CartographerStoreHook } from '../../state/store'
import type { CopiedLineStyle } from '../../state/toolSlice'
import type { BorderPatch, Segment } from '@europe-historical-atlas/core/data/borderOverrides'

/** What `{Line}` dresses: the stretch's segments, or the whole border between two territories. */
export interface LineTarget {
  /** The stretch's segments. */
  segments: readonly Segment[]
  /** The two territories when the scope is the whole border, else `null`. */
  pair: readonly [string, string] | null
  /** Whom it separates, already named — for the history's label. */
  between: string
}

/** The gestures of `{Line}`: a pattern, an ink, a weight, a style pasted — each one undoable step. */
export interface LineDress {
  /** Dress with a pattern, `null` for *Auto*. */
  onHand: (hand: string | null) => void
  /** Dress with an ink, `null` for automatic (CARTO-665). */
  onColor: (color: string | null) => void
  /** Dress with a weight, `null` for *Auto* (CARTO-665). */
  onWeight: (weight: number | null) => void
  /** Dress with an opacity from `0` to `1`, `null` for the rule's (2026-12-08). */
  onOpacity: (opacity: number | null) => void
  /** Lay it close up only, `null` at every level (2026-12-08). */
  onCloseUpOnly: (closeUpOnly: boolean | null) => void
  /** Lay a copied style — pattern, ink and weight at once — as one undoable step (the dev, 2026-12-07). */
  onStyle: (style: CopiedLineStyle) => void
}

/**
 * The gestures that dress what `{Line}` points at — a run override for the stretch, a pair override for the whole
 * border — each named in the history by what it set and what it dressed.
 * @param store - the store
 * @param target - the stretch, the pair when the whole border is chosen, and whom it separates
 * @returns the gestures
 */
export function useLineDress(store: CartographerStoreHook, target: LineTarget): LineDress {
  // Store actions
  const dressSegments = store((state) => state.dressSegments)
  const dressPair = store((state) => state.dressPair)

  // Context
  const border = useTranslation(BORDER_MESSAGES)

  // Handlers
  const dress = (patch: BorderPatch, what: string) => {
    const label = border('dressStep', { hand: what, between: target.between })
    if (target.pair !== null) dressPair(target.pair, patch, { kind: 'dress-pair', label })
    else dressSegments(target.segments, patch, { kind: 'dress-run', label })
  }

  // Return
  return {
    onHand: (hand) => {
      dress({ hand }, border('handName', { hand: hand ?? 'auto' }))
    },
    onColor: (color) => {
      dress({ color }, border('colourName', { colour: color ?? 'auto' }))
    },
    onWeight: (weight) => {
      dress({ weight }, border('weightName', { weight: weightKey(weight) }))
    },
    onOpacity: (opacity) => {
      dress(
        { opacity },
        border('opacityName', {
          opacity: opacity === null ? 'auto' : String(Math.round(opacity * 100)),
        })
      )
    },
    onCloseUpOnly: (closeUpOnly) => {
      dress({ closeUpOnly }, border('reachName', { reach: closeUpOnly === true ? 'close' : 'all' }))
    },
    onStyle: (style) => {
      dress({ ...style }, border('pastedStyle'))
    },
  }
}
