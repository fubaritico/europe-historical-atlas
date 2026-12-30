import { NO_COLOUR } from '@europe-historical-atlas/core/data/yearFormat'

import type { TerritoryMessageKey } from '../../i18n/territory'
import type { SyncTerritoryMessageKey } from '../i18n/syncTerritory'
import type { SyncCell, SyncField } from '@europe-historical-atlas/core/data/territorySync'
import type { Translate } from '@europe-historical-atlas/core/i18n/catalogue'

/** What a value is worded with. */
export interface SyncWords {
  /** The dialogue's messages. */
  t: Translate<SyncTerritoryMessageKey>
  /** The ranks' names. */
  territory: Translate<TerritoryMessageKey>
  /**
   * A record of the CMS, named.
   * @param record - its number
   * @returns « Kingdom of France (Q70972) »
   */
  suzerainName: (record: number) => string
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
  if (field === 'rank') return words.territory('rankName', { rank: String(value) })
  if (field === 'suzerain' && value === 'sovereign') return words.t('sovereign')
  if (field === 'suzerain') return words.suzerainName(Number(value))
  if (value === NO_COLOUR && field === 'colour') return words.t('noColour')
  return String(value)
}
