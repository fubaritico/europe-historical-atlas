import { fetchWithin } from '@europe-historical-atlas/core/utils/fetchWithin'

import { lotUrl, readLotAnswer } from './placeLot'
import {
  WIKIDATA_ID,
  WIKIDATA_USER_AGENT,
  entityUrl,
  readPlaceEntity,
  readSearchAnswer,
  searchUrl,
} from './wikidataPlace'

import type { WikidataPlace } from './wikidataPlace'
import type { FetchLike } from '@europe-historical-atlas/core/utils/fetchWithin'
import type { Endpoint, PayloadRequest } from 'payload'

/** What the handlers read of Payload's request — structural, so a test hands them a literal. */
export type LookupRequest = Pick<PayloadRequest, 'user' | 'query' | 'routeParams'>

/** Wikidata answered, but not with what was asked: its HTTP status is kept, a 404 or a 400 being an id it does not know. */
export class WikidataHttpError extends Error {
  /** The HTTP status. */
  readonly status: number

  /**
   * @param status - the HTTP status
   */
  constructor(status: number) {
    super(`HTTP ${String(status)}`)
    this.status = status
  }
}

/**
 * Ask Wikidata and read its answer — the one way this package fetches from it. Throws on any failure: the routes
 * turn that into the form's sentence, the seed lets it stop the run.
 * @param fetchFile - how to fetch
 * @param url - what to ask
 * @param read - how to read the answer
 * @returns what `read` made of it
 */
export async function fetchWikidata<T>(
  fetchFile: FetchLike,
  url: string,
  read: (value: unknown) => T
): Promise<T> {
  const response = await fetchFile(url, { headers: { 'User-Agent': WIKIDATA_USER_AGENT } })
  if (!response.ok) throw new WikidataHttpError(response.status)
  return read(await response.json())
}

/**
 * Read the place one item describes, throwing on any failure.
 * @param id - its item
 * @param fetchFile - how to fetch
 * @returns the place
 */
export function fetchPlaceEntity(
  id: string,
  fetchFile: FetchLike = fetchWithin
): Promise<WikidataPlace> {
  return fetchWikidata(fetchFile, entityUrl(id), readPlaceEntity)
}

/** What the form is told when Wikidata cannot be reached — the gesture is to try again. */
const UNREACHABLE = 'Wikidata ne répond pas, réessayez.'

/** What the form is told of an id Wikidata does not know — trying again would change nothing. */
const UNKNOWN_ID = 'Wikidata ne connaît pas cet identifiant.'

/**
 * Ask Wikidata and read its answer, or turn any failure into the form's sentence.
 * @param fetchFile - how to fetch
 * @param url - what to ask
 * @param read - how to read the answer
 * @param told - the answer to a failure the caller can name, or `null` for « try again »
 * @returns the JSON response for the form
 */
async function askWikidata(
  fetchFile: FetchLike,
  url: string,
  read: (value: unknown) => unknown,
  told: (error: unknown) => Response | null = () => null
): Promise<Response> {
  try {
    return Response.json(await fetchWikidata(fetchFile, url, read))
  } catch (error: unknown) {
    const known = told(error)
    if (known !== null) return known
    // The detail stays in the server's log; the form gets what it can act on.
    console.error(`[CMS] Wikidata failed on ${url}`, error)
    return Response.json({ error: UNREACHABLE }, { status: 502 })
  }
}

/**
 * The French name a search was asked for.
 * @param request - the request
 * @returns the name, or `null` when there is none worth searching
 */
function nameOf(request: LookupRequest): string | null {
  const name = request.query.name
  return typeof name === 'string' && name.trim() !== '' ? name.trim() : null
}

/**
 * Search the items a French name may mean. Signed-in contributors only.
 * @param request - the request: `?name=Paris`
 * @param fetchFile - how to fetch
 * @returns the candidates, or the reason there are none
 */
export async function searchPlaces(
  request: LookupRequest,
  fetchFile: FetchLike = fetchWithin
): Promise<Response> {
  if (request.user === null) return Response.json({ error: 'Non connecté.' }, { status: 401 })
  const name = nameOf(request)
  if (name === null) return Response.json({ error: 'Écrivez d’abord un nom.' }, { status: 400 })
  return askWikidata(fetchFile, searchUrl(name), readSearchAnswer)
}

/**
 * Read what one item describes. Signed-in contributors only.
 * @param request - the request: `/wikidata/Q90`
 * @param fetchFile - how to fetch
 * @param read - how to read the item
 * @returns what `read` made of it, or the reason it cannot be read
 */
export async function answerItem(
  request: LookupRequest,
  fetchFile: FetchLike,
  read: (value: unknown) => unknown
): Promise<Response> {
  if (request.user === null) return Response.json({ error: 'Non connecté.' }, { status: 401 })
  const id = request.routeParams?.id
  if (typeof id !== 'string' || !WIKIDATA_ID.test(id)) {
    return Response.json({ error: 'Identifiant Wikidata invalide.' }, { status: 400 })
  }
  return askWikidata(fetchFile, entityUrl(id), read, (error) => {
    // 400: a number past the largest Wikidata gives
    if (!(error instanceof WikidataHttpError) || ![400, 404].includes(error.status)) return null
    console.warn(`[CMS] Wikidata does not know ${id}`)
    return Response.json({ error: UNKNOWN_ID }, { status: 404 })
  })
}

/**
 * Read the place one item describes. Signed-in contributors only.
 * @param request - the request: `/wikidata/Q90`
 * @param fetchFile - how to fetch
 * @returns the place, or the reason it cannot be read
 */
export function readPlace(
  request: LookupRequest,
  fetchFile: FetchLike = fetchWithin
): Promise<Response> {
  return answerItem(request, fetchFile, readPlaceEntity)
}

/**
 * Read the lot one item lies in today — its countries and its regions, every one Wikidata gives (CMS-414). Signed-in
 * contributors only.
 * @param request - the request: `/wikidata/Q90/lot`
 * @param fetchFile - how to fetch
 * @returns the lot, or the reason it cannot be read
 */
export async function readPlaceLot(
  request: LookupRequest,
  fetchFile: FetchLike = fetchWithin
): Promise<Response> {
  if (request.user === null) return Response.json({ error: 'Non connecté.' }, { status: 401 })
  const id = request.routeParams?.id
  if (typeof id !== 'string' || !WIKIDATA_ID.test(id)) {
    return Response.json({ error: 'Identifiant Wikidata invalide.' }, { status: 400 })
  }
  return askWikidata(fetchFile, lotUrl(id), readLotAnswer)
}

/**
 * The three routes the place form calls: `/api/places/wikidata-search?name=…`, `/api/places/wikidata/:id` and
 * `/api/places/wikidata/:id/lot`.
 */
export const placeEndpoints: Endpoint[] = [
  { path: '/wikidata-search', method: 'get', handler: (request) => searchPlaces(request) },
  { path: '/wikidata/:id', method: 'get', handler: (request) => readPlace(request) },
  { path: '/wikidata/:id/lot', method: 'get', handler: (request) => readPlaceLot(request) },
]
