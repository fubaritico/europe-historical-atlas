import { fetchWithin } from '@europe-historical-atlas/core/utils/fetchWithin'

import { answerItem } from './placeEndpoints'
import { readTerritoryEntity } from './wikidataTerritory'

import type { LookupRequest } from './placeEndpoints'
import type { FetchLike } from '@europe-historical-atlas/core/utils/fetchWithin'
import type { Endpoint } from 'payload'

/**
 * Read the territory one item describes. Signed-in contributors only.
 * @param request - the request: `/wikidata/Q1649871`
 * @param fetchFile - how to fetch
 * @returns the territory, or the reason it cannot be read
 */
export function readTerritory(
  request: LookupRequest,
  fetchFile: FetchLike = fetchWithin
): Promise<Response> {
  return answerItem(request, fetchFile, readTerritoryEntity)
}

/** The route the territory's form calls: `/api/territories/wikidata/:id`. Its search by name is the places' one. */
export const territoryWikidataEndpoints: Endpoint[] = [
  { path: '/wikidata/:id', method: 'get', handler: (request) => readTerritory(request) },
]
