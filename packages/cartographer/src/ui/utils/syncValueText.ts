import { NO_COLOUR } from '@europe-historical-atlas/core/data/yearFormat'

import type { PolityMessageKey } from '../../i18n/polity'
import type { SyncPolityMessageKey } from '../i18n/syncPolity'
import type { SyncCell, SyncField } from '@europe-historical-atlas/core/data/politySync'
import type { Translate } from '@europe-historical-atlas/core/i18n/catalogue'

/** What a value is worded with. */
export interface SyncWords {
  /** The dialogue's messages. */
  t: Translate<SyncPolityMessageKey>
  /** The ranks' names. */
  polity: Translate<PolityMessageKey>
  /**
   * A territory of the CMS, named.
   * @param territory - its number
   * @returns « Kingdom of France (Q70972) »
   */
  suzerainName: (territory: number) => string
}

/**
 * A side's value, as the middle column writes it.
 * @param field - the field
 * @param cell - what the side holds
 * @param words - what it is worded with
 * @returns the text
 */
export function syncValueText(field: SyncField, cell: SyncCell, words: SyncWords): string {
  const { value } = cell
  if (value === null) return words.t('empty')
  if (field === 'rank') return words.polity('rankName', { rank: String(value) })
  if (field === 'suzerain' && value === 'sovereign') return words.t('sovereign')
  if (field === 'suzerain') return words.suzerainName(Number(value))
  if (value === NO_COLOUR && field === 'colour') return words.t('noColour')
  return String(value)
}
