import { mapLinksAbove, syncedPolity } from '@europe-historical-atlas/core/data/politySyncExchange'

import type { CartographerStore } from '../../state/store'
import type { SyncValues } from '@europe-historical-atlas/core/data/politySync'
import type { SyncRequest } from '@europe-historical-atlas/core/data/politySyncExchange'
import type { YearPolity } from '@europe-historical-atlas/core/data/yearFormat'

/** What both synchronisations with the CMS write (CARTO-794, one polity; CARTO-842, a whole map), side by side. */

/**
 * What the CMS is asked to write on a polity's territory.
 * @param document - the map
 * @param document.polities
 * @param document.year
 * @param polity - the polity
 * @param values - the values picked on the map
 * @returns the request
 */
export function cmsRequest(
  { polities, year }: Pick<CartographerStore['document'], 'polities' | 'year'>,
  polity: YearPolity,
  values: SyncValues
): SyncRequest {
  return { year, map: String(year), values, above: mapLinksAbove(polity, polities) }
}

/** The state both read the map's side from. */
type MapState = Pick<CartographerStore, 'document' | 'territories'>

/**
 * The polity as the CMS's values leave it on the map, tied to its territory.
 * @param state - the store's state **now**: the polity may have been edited since the click
 * @param state.document
 * @param state.territories
 * @param id - the polity
 * @param values - the values picked in the CMS
 * @param territory - its territory's number
 * @returns the polity; `'same'` when nothing changes on the map; `'gone'` when it is no longer there
 */
export function mapSideOf(
  { document, territories }: MapState,
  id: string,
  values: SyncValues,
  territory: number
): YearPolity | 'same' | 'gone' {
  const found = document.polities.find((each) => each.id === id)
  if (found === undefined) return 'gone'
  const { territory: number, ...untied } = found
  // A number no territory has any more ties nothing: the one chosen takes its place. A good one changes by its box alone
  const held = territories.some((each) => each.id === number) ? found : untied
  // Nothing for the map, and already tied: no step of its history that changes nothing
  if (Object.keys(values).length === 0 && 'territory' in held) return 'same'
  return syncedPolity(held, document.polities, values, territory)
}
