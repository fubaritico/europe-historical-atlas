import {
  syncTerritoryListSchema,
  syncTerritorySchema,
} from '@europe-historical-atlas/core/data/territorySyncExchange'

import { territoryAddedOf } from './cmsTerritory'

import type { TerritoryAdded } from './cmsTerritory'
import type { SyncTerritory } from '@europe-historical-atlas/core/data/territorySync'
import type { SyncRequest } from '@europe-historical-atlas/core/data/territorySyncExchange'
import type { FetchLike } from '@europe-historical-atlas/core/utils/fetchWithin'

/**
 * « Synchronize territory » from the page (CARTO-794): one territory of the CMS, read and written — or every one, read for a
 * whole map (CARTO-842) —, through the dev server's
 * endpoint (`devServer/cmsTerritorySync.ts`).
 */

/** How a reading or a writing ended — the same failures as « Ajouter au CMS ». */
export type SyncAnswer =
  /** The territory, as the CMS holds it. */
  { kind: 'read'; territory: SyncTerritory } | Exclude<TerritoryAdded, { kind: 'linked' }>

/** Why a reading or a writing did not go through. */
export type SyncFailure = Exclude<SyncAnswer, { kind: 'read' }>

/** How the reading of every territory ended. */
export type SyncListAnswer = { kind: 'read'; territories: SyncTerritory[] } | SyncFailure

/** The port the dialogue synchronises through; it never throws for an answer of the server, only when that is gone. */
export interface CmsSyncPort {
  /**
   * Read a territory as it stands in a year.
   * @param id - its number
   * @param year - the map's year
   * @returns how it ended
   */
  read(id: number, year: number): Promise<SyncAnswer>
  /**
   * Read every territory as it stands in a year.
   * @param year - the map's year
   * @returns how it ended
   */
  readAll(year: number): Promise<SyncListAnswer>
  /**
   * Write on a territory.
   * @param id - its number
   * @param asked - what to write
   * @returns how it ended, the territory as the CMS now holds it
   */
  write(id: number, asked: SyncRequest): Promise<SyncAnswer>
}

/**
 * Read the dev server's answer.
 * @param status - its HTTP status
 * @param body - its JSON, or `null`
 * @returns how it ended — a 200 with no territory in it is refused
 */
export function syncAnswerOf(status: number, body: unknown): SyncAnswer {
  if (status === 200) {
    const read = syncTerritorySchema.safeParse((body as { territory?: unknown } | null)?.territory)
    return read.success
      ? { kind: 'read', territory: read.data }
      : { kind: 'refused', reason: 'the dev server answered a malformed territory' }
  }
  return failureOf(status, body)
}

/**
 * Why the dev server's answer is no reading.
 * @param status - its HTTP status
 * @param body - its JSON, or `null`
 * @returns the failure
 */
function failureOf(status: number, body: unknown): SyncFailure {
  const failed = territoryAddedOf(status, body)
  return failed.kind === 'linked'
    ? { kind: 'refused', reason: `the dev server answered HTTP ${String(status)}` }
    : failed
}

/**
 * Read the dev server's answer of every territory.
 * @param status - its HTTP status
 * @param body - its JSON, or `null`
 * @returns how it ended — a 200 with no list in it is refused
 */
export function syncListAnswerOf(status: number, body: unknown): SyncListAnswer {
  if (status !== 200) return failureOf(status, body)
  const listed = (body as { territories?: unknown } | null)?.territories
  const read = syncTerritoryListSchema.safeParse(listed)
  return read.success
    ? { kind: 'read', territories: read.data }
    : { kind: 'refused', reason: 'the dev server answered a malformed list' }
}

/**
 * The port over the dev server's endpoint.
 * @param route - « Ajouter au CMS »'s route, the synchronisation's under it
 * @param fetchFile - how to fetch
 * @returns the port
 */
export function createCmsSyncClient(route: string, fetchFile: FetchLike): CmsSyncPort {
  const ask = async (path: string, init?: RequestInit): Promise<[number, unknown]> => {
    const response = await fetchFile(`${route}${path}`, init)
    return [response.status, await response.json().catch(() => null)]
  }
  const send = async (path: string, init?: RequestInit): Promise<SyncAnswer> =>
    syncAnswerOf(...(await ask(path, init)))
  return {
    read: (id, year) => send(`/${String(id)}/sync?year=${String(year)}`),
    readAll: async (year) => syncListAnswerOf(...(await ask(`/sync?year=${String(year)}`))),
    write: (id, asked) =>
      send(`/${String(id)}/sync`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(asked),
      }),
  }
}
