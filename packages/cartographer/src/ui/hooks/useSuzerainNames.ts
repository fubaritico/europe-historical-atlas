import { SYNC_TERRITORY_MESSAGES } from '../i18n/syncTerritory'

import { useTranslation } from './useTranslation'

import type { CartographerStoreHook } from '../../state/store'

/**
 * A suzerain named in a synchronisation with the CMS: its record's name in the CMS, with its Wikidata item when it has one.
 * @param store - the store holding the CMS's records
 * @returns the naming, from a record's number
 */
export function useSuzerainNames(store: CartographerStoreHook): (record: number) => string {
  // Store
  const records = store((state) => state.cmsTerritories)

  // Context
  const t = useTranslation(SYNC_TERRITORY_MESSAGES)

  // Return
  return (record) => {
    const known = records.find(({ id }) => id === record)
    if (known === undefined) return `n° ${String(record)}`
    return known.wikidata === null
      ? known.name
      : t('numbered', { name: known.name, id: known.wikidata })
  }
}
