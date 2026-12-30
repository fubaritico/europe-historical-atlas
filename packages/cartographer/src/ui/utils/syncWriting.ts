import {
  mapLinksAbove,
  syncedTerritory,
} from '@europe-historical-atlas/core/data/territorySyncExchange'

import type { CartographerStore } from '../../state/store'
import type { SyncValues } from '@europe-historical-atlas/core/data/territorySync'
import type { SyncRequest } from '@europe-historical-atlas/core/data/territorySyncExchange'
import type { YearTerritory } from '@europe-historical-atlas/core/data/yearFormat'

/** What both synchronisations with the CMS write (CARTO-794, one territory; CARTO-842, a whole map), side by side. */

/**
 * What the CMS is asked to write on a territory's record.
 * @param document - the map
 * @param document.territories
 * @param document.year
 * @param territory - the territory
 * @param values - the values picked on the map
 * @returns the request
 */
export function cmsRequest(
  { territories, year }: Pick<CartographerStore['document'], 'territories' | 'year'>,
  territory: YearTerritory,
  values: SyncValues
): SyncRequest {
  return { year, map: String(year), values, above: mapLinksAbove(territory, territories) }
}

/** The state both read the map's side from. */
type MapState = Pick<CartographerStore, 'document' | 'cmsTerritories'>

/**
 * The territory as the CMS's values leave it on the map, tied to its record.
 * @param state - the store's state **now**: the territory may have been edited since the click
 * @param state.document
 * @param state.cmsTerritories
 * @param id - the territory
 * @param values - the values picked in the CMS
 * @param cmsId - its record's number
 * @returns the territory; `'same'` when nothing changes on the map; `'gone'` when it is no longer there
 */
export function mapSideOf(
  { document, cmsTerritories: records }: MapState,
  id: string,
  values: SyncValues,
  cmsId: number
): YearTerritory | 'same' | 'gone' {
  const found = document.territories.find((each) => each.id === id)
  if (found === undefined) return 'gone'
  const { cmsId: tied, ...untied } = found
  // A number no record has any more ties nothing: the one chosen takes its place. A good one changes by its box alone
  const held = records.some((each) => each.id === tied) ? found : untied
  // Nothing for the map, and already tied: no step of its history that changes nothing
  if (Object.keys(values).length === 0 && 'cmsId' in held) return 'same'
  return syncedTerritory(held, document.territories, values, cmsId)
}
