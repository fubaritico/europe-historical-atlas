import { weightKey } from '../../../utils/borderInk'

import type { BorderMessageKey } from '../../../i18n/border'
import type { OverridesPanelMessageKey } from '../i18n'
import type { OverrideRow } from './overrideRows'
import type { Translate } from '@europe-historical-atlas/core/i18n/catalogue'

/** A row's words. */
export interface OverrideWords {
  /** The override by its place — *"Surcharge 1"* — the dialog's title and the buttons' names. */
  numbered: string
  /** The row's name: its place and its weight (the dev, 2026-12-07: *"surcharge 1, épais, surcharge 3, normal"*). */
  name: string
  /** The tooltip: how long the stretch is, or the whole border it dresses, then what it sets. */
  details: string
}

/**
 * Word a row of `{Overrides}` **by its place, never by the territories it touches** (the dev, 2026-12-07): a stretch laid
 * on a suzerain's extent runs along twenty territories, and naming them all filled the row, the tooltip and the dialog. A
 * weight the override does not set is the rule's: normal.
 * @param row - the row
 * @param number - its place in the list, from 1
 * @param words - the panel's words and the shared border vocabulary
 * @param words.t - the panel's words
 * @param words.border - the shared border vocabulary
 * @returns its words
 */
export function overrideWords(
  row: OverrideRow,
  number: number,
  words: { t: Translate<OverridesPanelMessageKey>; border: Translate<BorderMessageKey> }
): OverrideWords {
  const { t, border } = words
  const weight = border('weightName', { weight: weightKey(row.weight ?? 1) })
  const parts = [
    row.hand === null ? null : border('handName', { hand: row.hand }),
    row.color === null ? null : border('colourName', { colour: row.color }),
    row.weight === null ? null : border('weightName', { weight: weightKey(row.weight) }),
  ].filter((part): part is string => part !== null)
  const style = parts.length === 0 ? t('fact') : parts.join(' · ')
  const length = t('segments', { count: row.segments.length })
  const what =
    row.kind === 'pair' ? row.label : row.orphaned ? `${length} · ${border('orphaned')}` : length
  return {
    numbered: t('numbered', { number }),
    name: t('name', { number, weight }),
    details: t('details', { what, style }),
  }
}
