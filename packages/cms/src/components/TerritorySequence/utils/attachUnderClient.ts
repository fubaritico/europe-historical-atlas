/**
 * The territory page's one write (CMS-777): put cities under its authority at a year, on the CMS's server. No React
 * here, so it is exercised with a stub fetch.
 */

import type { UnderResult } from '../../../authorityElements/attachCitiesUnder'

/** What attaching answers: each city's result, or the sentence that refused the whole. */
export type UnderAnswer = { ok: true; results: UnderResult[] } | { ok: false; message: string }

/** Said when the route cannot be reached. */
const SERVER_DOWN =
  'La réponse de l’outil de contribution n’est pas arrivée : réessayez — une ville déjà rattachée ne le sera pas deux fois.'

/**
 * Put cities under a territory's authority at a year.
 * @param territory - the territory, by id
 * @param year - the year
 * @param places - the cities' places, by id
 * @param fetchFile - how to fetch; the browser's in the page
 * @returns each city's result, or the sentence to show
 */
export async function attachUnderClient(
  territory: number | string,
  year: number,
  places: readonly (number | string)[],
  fetchFile: typeof fetch = fetch
): Promise<UnderAnswer> {
  let response: Response
  try {
    response = await fetchFile(`/api/territories/${encodeURIComponent(String(territory))}/cities`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ year, places }),
    })
  } catch (error: unknown) {
    console.error('[CMS] the route of a territory’s cities could not be reached', error)
    return { ok: false, message: SERVER_DOWN }
  }
  const body: unknown = await response.json().catch(() => null)
  const read = (typeof body === 'object' && body !== null ? body : {}) as {
    results?: unknown
    error?: unknown
  }
  if (response.ok && Array.isArray(read.results))
    return { ok: true, results: read.results as UnderResult[] }
  const message =
    typeof read.error === 'string'
      ? read.error
      : `Réponse inattendue du rattachement (${String(response.status)}).`
  console.error(`[CMS] putting cities under a territory failed: ${message}`)
  return { ok: false, message }
}
