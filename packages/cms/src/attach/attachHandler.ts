/**
 * The route both pages attach cities through (CMS-507 for a title, CMS-777 for a territory): `POST
 * /api/<collection>/:id/cities` with `{ year, places }` — its inputs read, its refusals said, and one attachment at a
 * time in this server, whichever page or script sends it.
 */

import type { Endpoint, Payload, PayloadRequest } from 'payload'

/** What an operation asks of Payload. */
export type AttachPort = Pick<Payload, 'find' | 'findByID' | 'create' | 'update'>

/**
 * A refusal of the whole operation, said as is: for a title, the year outside its years or no source line to infer
 * from; for a territory, no element « sous l'autorité de » covering the year.
 */
export class AttachRefusal extends Error {}

/** What the handler reads of Payload's request — structural, so a test hands it a literal. */
export type AttachRequest = Pick<PayloadRequest, 'user' | 'routeParams'> & {
  /** The body, read as JSON. */
  readonly json?: () => Promise<unknown>
}

/** What the body must hold: the year, and the cities' places by id. */
interface AttachBody {
  /** The year — the map's. */
  readonly year: number
  /** The places, by id. */
  readonly places: readonly number[]
}

/** The most cities one call attaches — a district, not the base (review SEC-003). */
export const MOST_PLACES = 500

/**
 * A record's id as sent — a positive whole number, or its digits as text, as a script reading JSON may send it.
 * @param value - what was sent
 * @returns the id, or `null` when it is not one
 */
function idOf(value: unknown): number | null {
  const id = typeof value === 'string' && /^\d+$/.test(value) ? Number(value) : value
  return typeof id === 'number' && Number.isSafeInteger(id) && id > 0 ? id : null
}

/**
 * The body, when it is one.
 * @param value - what was sent
 * @returns the body, or `null` when it is not one
 */
function bodyOf(value: unknown): AttachBody | null {
  if (typeof value !== 'object' || value === null) return null
  const { year, places } = value as { year?: unknown; places?: unknown }
  if (typeof year !== 'number' || !Number.isInteger(year)) return null
  if (!Array.isArray(places) || places.length === 0 || places.length > MOST_PLACES) return null
  const ids = places.map(idOf)
  if (ids.some((id) => id === null)) return null
  return { year, places: ids as number[] }
}

/** An operation of the route: attach places to a record — a title, or a territory (CMS-777) — at a year. */
export type AttachOperation<Result> = (
  payload: AttachPort,
  id: number | string,
  year: number,
  places: readonly (number | string)[]
) => Promise<Result[]>

/**
 * Attach cities to a title (CMS-507) or to a territory (CMS-777) at a year: `POST /api/<collection>/:id/cities` with
 * `{ year, places }`. Signed-in contributors only, one attachment at a time. Answers what became of each city; the
 * operation's own refusal (`AttachRefusal`) refuses the whole of it with its sentence.
 * @param request - the request
 * @param payload - Payload, or a stand-in for its four calls
 * @param attach - the operation
 * @returns `{ results }`, or `{ error }` with its status
 */
export async function attachHandler<Result>(
  request: AttachRequest,
  payload: AttachPort,
  attach: AttachOperation<Result>
): Promise<Response> {
  if (!request.user) return Response.json({ error: 'Non connecté.' }, { status: 401 })
  const id = idOf(request.routeParams?.id)
  const body = bodyOf(await request.json?.().catch(() => null))
  if (id === null || body === null) {
    return Response.json(
      {
        error: `Demande illisible : il faut le numéro de la fiche, une année entière et de 1 à ${String(MOST_PLACES)} lieux, par leur numéro.`,
      },
      { status: 400 }
    )
  }
  // One attachment at a time in this server — the page's and the script's alike — so two never read a city then
  // write it over each other (review QUAL-001)
  const turn = queue.then(() => attach(payload, id, body.year, body.places))
  queue = turn.then(
    () => undefined,
    () => undefined
  )
  try {
    const results = await turn
    return Response.json({ results })
  } catch (error: unknown) {
    if (error instanceof AttachRefusal)
      return Response.json({ error: error.message }, { status: 422 })
    throw error
  }
}

/** The attachments of this server, one after the other: each waits for the one before it to end, well or not. */
let queue: Promise<unknown> = Promise.resolve()

/**
 * The route of a collection's cities, run by its operation.
 * @param attach - the operation: a title's, or a territory's
 * @returns the route `POST /:id/cities`
 */
export function attachEndpoints<Result>(attach: AttachOperation<Result>): Endpoint[] {
  return [
    {
      path: '/:id/cities',
      method: 'post',
      handler: (request) => attachHandler(request, request.payload, attach),
    },
  ]
}
