/**
 * What a city's sheet reads of the elements « sous l'autorité de » at its year (CMS-778): the territories an element covers
 * — the ones its « Sous l'autorité de » offers — and the chain of the territory chosen, named. Two routes of the
 * collection, signed-in contributors only; the computation is `core`'s, the same the save's rule and the export read.
 */

import {
  authorityElementIndex,
  territoryChain,
  territoryPaths,
} from '@europe-historical-atlas/core/data/territoryChain'

import { authorityElementsOfBase, territoriesCoveredAt } from './authorityElementsOfBase'

import type { ChainEnd } from '@europe-historical-atlas/core/data/chainEnd'
import type { Endpoint, PayloadRequest } from 'payload'

/** What the handlers read of Payload's request — structural, so a test hands it a literal. */
export type AuthorityRequest = Pick<PayloadRequest, 'user' | 'query' | 'payload'>

/** One reading of a chain, as the sheet shows it: the territories named, from the city's up, and how it ends. */
export interface NamedReading {
  /** The territories, the one the city is under first. */
  readonly territories: readonly { readonly id: number; readonly name: string }[]
  /** How it ends. */
  readonly end: ChainEnd
}

/**
 * A whole number a query parameter holds.
 * @param value - the parameter
 * @returns the number, or `null` when it is not one
 */
function wholeOf(value: unknown): number | null {
  return typeof value === 'string' && /^-?\d+$/.test(value) ? Number(value) : null
}

/**
 * The territories an element covers in a year: `GET /api/authority-elements/covered?year=1400`.
 * @param request - the request
 * @returns `{ territories }`, or `{ error }` with its status
 */
export async function coveredHandler(request: AuthorityRequest): Promise<Response> {
  if (!request.user) return Response.json({ error: 'Non connecté.' }, { status: 401 })
  const year = wholeOf(request.query.year)
  if (year === null)
    return Response.json(
      { error: 'Demande illisible : il faut une année entière.' },
      { status: 400 }
    )
  const index = authorityElementIndex(await authorityElementsOfBase(request))
  return Response.json({ territories: territoriesCoveredAt(index, year) })
}

/** The content languages a chain's names are read in; French when the query names none of them. */
const LOCALES = ['fr', 'en'] as const

/**
 * The chain of a territory in a year, named in the content language — French where a name lacks it:
 * `GET /api/authority-elements/chain?territory=12&year=1400&locale=en`.
 * @param request - the request
 * @returns `{ readings }`, or `{ error }` with its status
 */
export async function chainHandler(request: AuthorityRequest): Promise<Response> {
  if (!request.user) return Response.json({ error: 'Non connecté.' }, { status: 401 })
  const territory = wholeOf(request.query.territory)
  const year = wholeOf(request.query.year)
  if (territory === null || territory <= 0 || year === null)
    return Response.json(
      { error: 'Demande illisible : il faut le numéro du territoire et une année entière.' },
      { status: 400 }
    )
  const index = authorityElementIndex(await authorityElementsOfBase(request))
  const paths = territoryPaths(territoryChain(index, territory, year))
  const ids = [...new Set(paths.flatMap((path) => path.territories))]
  const { docs } = await request.payload.find({
    collection: 'territories',
    where: { id: { in: ids } },
    depth: 0,
    pagination: false,
    locale: LOCALES.find((code) => code === request.query.locale) ?? 'fr',
    fallbackLocale: 'fr',
    select: { name: true, cmsName: true },
  })
  const names = new Map(docs.map((doc) => [doc.id, doc.cmsName ?? doc.name]))
  const readings: NamedReading[] = paths.map((path) => ({
    territories: path.territories.map((id) => ({ id, name: names.get(id) ?? `n° ${String(id)}` })),
    end: path.end,
  }))
  return Response.json({ readings })
}

/** The two routes, on the collection `authority-elements`. */
export const authorityEndpoints: Endpoint[] = [
  { path: '/covered', method: 'get', handler: (request) => coveredHandler(request) },
  { path: '/chain', method: 'get', handler: (request) => chainHandler(request) },
]
