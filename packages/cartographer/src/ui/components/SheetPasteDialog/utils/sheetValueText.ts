import type { PolityMessageKey } from '../../../../i18n/polity'
import type { SheetPasteMessageKey } from '../i18n'
import type { SheetField, SheetValue } from '@europe-historical-atlas/core/editor/pasteSheet'
import type { Translate } from '@europe-historical-atlas/core/i18n/catalogue'

/**
 * A sheet's value as the dialogue writes it: an empty one as a dash, a pin as yes or no, a style by its name (CARTO-841), a number or a text as it is.
 * @param field - the field it is of
 * @param value - the value
 * @param t - the dialogue's words
 * @param polity - the polities' vocabulary
 * @returns the text
 */
export function sheetValueText(
  field: SheetField,
  value: SheetValue,
  t: Translate<SheetPasteMessageKey>,
  polity: Translate<PolityMessageKey>
): string {
  if (value === null) return t('none')
  if (typeof value === 'boolean') return t(value ? 'yes' : 'no')
  return field === 'style' ? polity('styleName', { style: String(value) }) : String(value)
}
