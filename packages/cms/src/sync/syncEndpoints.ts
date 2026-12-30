import { APIError } from 'payload'

import { syncRequestSchema } from '@europe-historical-atlas/core/data/territorySyncExchange'

import {
  readSyncTerritories,
  readSyncTerritory,
  territoryOf,
  writeSyncTerritory,
} from './syncTerritory'

import type { Endpoint, PayloadRequest } from 'payload'

/**
 * The CMS's side of the Cartographer's « Synchronize territory » (CARTO-794), for whoever is signed in:
 * `GET /api/territories/:id/sync?year=1500` answers the territory as it stands in that year, `POST` writes the values
 * picked and answers it again, as the base now holds it; `GET /api/territories/sync?year=1500` answers every territory,
 * for a whole map (CARTO-842). Refusals in the shape of Payload's own, `{ errors }`, which the
 * Cartographer already reads.
 */

/**
 * An answer that refuses.
 * @param status - its status
 * @param message - the sentence
 * @returns the response
 */
function refusal(status: number, message: string): Response {
  return Response.json({ errors: [{ message }] }, { status })
}

/** What the handlers read of Payload's request — structural, so a test hands it a literal. */
export type SyncRouteRequest = Pick<PayloadRequest, 'user' | 'payload' | 'query'> &
  Partial<Pick<PayloadRequest, 'routeParams' | 'json'>>

/**
 * Run what a route does, a refusal of the CMS answered in its words — anything else goes on to Payload.
 * @param run - what the route does
 * @returns the response
 * @throws {unknown} what is no refusal of the CMS
 */
async function answered(run: () => Promise<object>): Promise<Response> {
  try {
    return Response.json(await run())
  } catch (error: unknown) {
    if (!(error instanceof APIError)) throw error
    console.warn(`[CMS] sync refused: ${error.message}`)
    // A validation names its fields apart from its sentence
    const fields = (error.data as { errors?: { message?: string }[] } | null | undefined)?.errors
    const said = fields?.map(({ message }) => message).filter((one) => one !== undefined) ?? []
    return refusal(error.status, said.length > 0 ? said.join(' ') : error.message)
  }
}

/**
 * The year a request names.
 * @param request - the request
 * @returns the year, or `null` when it names none
 */
function yearOf(request: SyncRouteRequest): number | null {
  const year = Number(request.query.year)
  return Number.isInteger(year) && year !== 0 ? year : null
}

/**
 * Read every territory, for a whole map.
 * @param request - the request
 * @returns the territories in the year asked, or the refusal
 */
export async function readAllSyncHandler(request: SyncRouteRequest): Promise<Response> {
  if (!request.user) return refusal(401, 'Non connecté.')
  const year = yearOf(request)
  if (year === null) return refusal(400, 'Demande illisible : il faut une année entière.')
  return answered(async () => ({
    territories: await readSyncTerritories({ payload: request.payload }, year),
  }))
}

/**
 * Read a territory for the dialogue.
 * @param request - the request
 * @returns the territory in the year asked, or the refusal
 */
export async function readSyncHandler(request: SyncRouteRequest): Promise<Response> {
  if (!request.user) return refusal(401, 'Non connecté.')
  const id = territoryOf(request.routeParams)
  const year = yearOf(request)
  if (id === null || year === null)
    return refusal(400, 'Demande illisible : il faut le numéro du territoire et une année entière.')
  return answered(() => readSyncTerritory({ payload: request.payload }, id, year))
}

/**
 * Write the values picked, then read the territory again.
 * @param request - the request
 * @returns the territory as the base now holds it, or the refusal
 */
export async function writeSyncHandler(request: SyncRouteRequest): Promise<Response> {
  if (!request.user) return refusal(401, 'Non connecté.')
  const id = territoryOf(request.routeParams)
  const body: unknown = await request.json?.().catch(() => null)
  const asked = syncRequestSchema.safeParse(body)
  if (id === null || !asked.success) return refusal(400, 'Demande illisible.')
  const base = { payload: request.payload }
  return answered(async () => {
    await writeSyncTerritory(base, id, asked.data)
    return readSyncTerritory(base, id, asked.data.year)
  })
}

/** The three routes, on the collection `territories`. */
export const syncEndpoints: Endpoint[] = [
  { path: '/sync', method: 'get', handler: (request) => readAllSyncHandler(request) },
  { path: '/:id/sync', method: 'get', handler: (request) => readSyncHandler(request) },
  { path: '/:id/sync', method: 'post', handler: (request) => writeSyncHandler(request) },
]
