import {
  syncRequestSchema,
  syncTerritoryListSchema,
  syncTerritorySchema,
} from '@europe-historical-atlas/core/data/territorySyncExchange'

import { CmsRefusalError, ask, headers } from './cmsTerritories'
import { answer } from './httpEndpoint'

import type { EndpointRequest, EndpointResponse } from './httpEndpoint'
import type { SyncTerritory } from '@europe-historical-atlas/core/data/territorySync'
import type { SyncRequest } from '@europe-historical-atlas/core/data/territorySyncExchange'
import type { FetchLike } from '@europe-historical-atlas/core/utils/fetchWithin'

/**
 * « Synchronize territory » on the dev server (CARTO-794): one territory of the CMS, read as it stands in the map's year and
 * written with the values the author picked, through the CMS's own route (`packages/cms/src/sync/`) and with the session
 * of whoever is signed in. Served under « Ajouter au CMS »'s route, which holds the guards and says the failures.
 */

/** One territory of the CMS, for the dialogue. */
export interface CmsTerritorySync {
  /**
   * Read a territory.
   * @param token - the session's token
   * @param id - its number
   * @param year - the map's year
   * @returns the territory
   */
  read(token: string, id: number, year: number): Promise<SyncTerritory>
  /**
   * Read every territory, for a whole map (CARTO-842).
   * @param token - the session's token
   * @param year - the map's year
   * @returns the territories
   */
  readAll(token: string, year: number): Promise<SyncTerritory[]>
  /**
   * Write on a territory.
   * @param token - the session's token
   * @param id - its number
   * @param asked - what to write
   * @returns the territory, as the CMS now holds it
   */
  write(token: string, id: number, asked: SyncRequest): Promise<SyncTerritory>
}

/** What a synchronisation's path names. */
export interface SyncRoute {
  /** The territory's number, or `null` for every one. */
  readonly id: number | null
  /** The year read, or `null` when the path gives none. */
  readonly year: number | null
}

/** `/42/sync`, with `?year=1500` for a reading; `/sync?year=1500` for every territory. */
const SYNC_PATH = /^(?:\/(\d+))?\/sync(?:\?year=(-?\d+))?$/

/**
 * What a path under the territories' route names, when it is a synchronisation's.
 * @param path - the path after the route
 * @returns the territory and the year, or `null` for another path
 */
export function syncRouteOf(path: string | undefined): SyncRoute | null {
  const read = SYNC_PATH.exec(path ?? '')
  if (read === null) return null
  return {
    id: read[1] === undefined ? null : Number(read[1]),
    year: read[2] === undefined ? null : Number(read[2]),
  }
}

/**
 * The CMS's answer, checked.
 * @param body - its JSON
 * @returns the territory
 * @throws {CmsRefusalError} when it is no territory
 */
function territoryIn(body: unknown): SyncTerritory {
  const read = syncTerritorySchema.safeParse(body)
  if (!read.success) throw new CmsRefusalError('the CMS answered a malformed territory')
  return read.data
}

/**
 * The territories over the CMS's route.
 * @param url - the CMS's address
 * @param fetchFile - how to fetch
 * @returns the port
 */
export function createCmsTerritorySync(url: string, fetchFile: FetchLike): CmsTerritorySync {
  const base = `${url.replace(/\/+$/, '')}/api/territories`
  const routeOf = (id: number) => `${base}/${String(id)}/sync`
  return {
    async read(token, id, year) {
      const address = `${routeOf(id)}?year=${String(year)}`
      return territoryIn(await ask(fetchFile, address, { headers: headers(token) }))
    },
    async readAll(token, year) {
      const address = `${base}/sync?year=${String(year)}`
      const body = await ask(fetchFile, address, { headers: headers(token) })
      const listed = (body as { territories?: unknown } | null)?.territories
      const read = syncTerritoryListSchema.safeParse(listed)
      if (!read.success) throw new CmsRefusalError('the CMS answered a malformed list')
      return read.data
    },
    async write(token, id, asked) {
      return territoryIn(
        await ask(fetchFile, routeOf(id), {
          method: 'POST',
          headers: headers(token),
          body: JSON.stringify(asked),
        })
      )
    },
  }
}

/**
 * The request's body, read as a synchronisation.
 * @param body - the body, as text
 * @returns the request, or `null` when it is none
 */
function askedIn(body: string): SyncRequest | null {
  try {
    const read = syncRequestSchema.safeParse(JSON.parse(body))
    return read.success ? read.data : null
  } catch {
    return null
  }
}

/**
 * Answer a synchronisation: `GET` reads, `POST` writes. The CMS's failures are thrown, for the endpoint to say.
 * @param request - the request, already known to come from this page
 * @param route - what its path names
 * @param sync - the territories
 * @param token - the session's token
 * @returns the answer, the territory in it — or every one
 */
export async function answerSync(
  request: EndpointRequest,
  route: SyncRoute,
  sync: CmsTerritorySync,
  token: string
): Promise<EndpointResponse> {
  if (request.method === 'GET') {
    if (route.year === null) {
      console.warn('[Cartographer dev server] refused a synchronisation: the year is missing')
      return answer(400, { reason: 'the year is missing' })
    }
    return route.id === null
      ? answer(200, { territories: await sync.readAll(token, route.year) })
      : answer(200, { territory: await sync.read(token, route.id, route.year) })
  }
  const asked = askedIn(request.body)
  if (asked === null || route.id === null) {
    console.warn('[Cartographer dev server] refused a synchronisation: the request cannot be read')
    return answer(400, { reason: 'the request cannot be read' })
  }
  return answer(200, { territory: await sync.write(token, route.id, asked) })
}
