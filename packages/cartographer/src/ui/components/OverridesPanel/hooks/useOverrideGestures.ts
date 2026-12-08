import { useTranslation } from '../../../hooks/useTranslation'
import { BORDER_MESSAGES } from '../../../i18n/border'
import { OVERRIDES_PANEL_MESSAGES } from '../i18n'

import type { CartographerStoreHook } from '../../../../state/store'
import type { CopiedLineStyle } from '../../../../state/toolSlice'
import type { OverrideRow } from '../utils/overrideRows'
import type { BorderPatch } from '@europe-historical-atlas/core/data/borderOverrides'

/** What a row of `{Overrides}` does to the document, each gesture one undoable step named by the row's place. */
export interface OverrideGestures {
  /** Lay an ink from the row's colour square, `null` for the rule's. */
  onInk: (row: OverrideRow, ink: string | null, title: string) => void
  /** Keep the row's style. */
  onCopy: (row: OverrideRow) => void
  /** Lay the style kept on the row. */
  onPaste: (row: OverrideRow, title: string) => void
  /** Delete the override. */
  onClear: (row: OverrideRow, title: string) => void
}

/**
 * The gestures of `{Overrides}`' rows: an ink, copy, paste, delete (the dev, 2026-12-07). A row dresses its stretch
 * again, or its pair — never by its place in the list, which a dressing moves.
 * @param store - the store
 * @param copied - the style kept, `null` while none is
 * @returns the gestures
 */
export function useOverrideGestures(
  store: CartographerStoreHook,
  copied: CopiedLineStyle | null
): OverrideGestures {
  // Store actions
  const clearOverride = store((state) => state.clearOverride)
  const dressSegments = store((state) => state.dressSegments)
  const dressPair = store((state) => state.dressPair)
  const copyLineStyle = store((state) => state.copyLineStyle)

  // Context
  const t = useTranslation(OVERRIDES_PANEL_MESSAGES)
  const border = useTranslation(BORDER_MESSAGES)

  // Handlers
  const dress = (row: OverrideRow, patch: BorderPatch, what: string, title: string) => {
    const label = border('dressStep', { hand: what, between: title })
    if (row.pair !== null) dressPair(row.pair, patch, { kind: 'dress-pair', label })
    else dressSegments(row.segments, patch, { kind: 'dress-run', label })
  }

  // Return
  return {
    onInk: (row, ink, title) => {
      dress(row, { color: ink }, border('colourName', { colour: ink ?? 'auto' }), title)
    },
    onCopy: (row) => {
      copyLineStyle({
        hand: row.hand,
        color: row.color,
        weight: row.weight,
        opacity: row.opacity,
        closeUpOnly: row.closeUpOnly,
      })
    },
    onPaste: (row, title) => {
      // The button is greyed and says why while nothing is kept (`StyleClipboard`); this guard only types it.
      if (copied !== null) dress(row, { ...copied }, border('pastedStyle'), title)
    },
    onClear: (row, title) => {
      clearOverride(row.kind, row.index, {
        kind: 'clear-override',
        label: t('clearStep', { what: title }),
      })
    },
  }
}
