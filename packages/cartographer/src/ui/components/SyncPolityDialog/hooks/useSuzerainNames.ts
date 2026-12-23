import { useTranslation } from '../../../hooks/useTranslation'
import { SYNC_POLITY_MESSAGES } from '../i18n'

import type { CartographerStoreHook } from '../../../../state/store'

/**
 * A suzerain named in « Synchronize polity »: its territory's name in the CMS, with its Wikidata item when it has one.
 * @param store - the store holding the CMS's territories
 * @returns the naming, from a territory's number
 */
export function useSuzerainNames(store: CartographerStoreHook): (territory: number) => string {
  // Store
  const territories = store((state) => state.territories)

  // Context
  const t = useTranslation(SYNC_POLITY_MESSAGES)

  // Return
  return (territory) => {
    const known = territories.find(({ id }) => id === territory)
    if (known === undefined) return `n° ${String(territory)}`
    return known.wikidata === null
      ? known.name
      : t('numbered', { name: known.name, id: known.wikidata })
  }
}
