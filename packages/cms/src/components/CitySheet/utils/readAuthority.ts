/**
 * The sheet's reads of the elements « sous l'autorité de » at its year (CMS-778): the territories covered, and the chain of
 * the one chosen. No React here, so it is exercised with a stub fetch. A read that fails throws, its cause named, for
 * its hook to say on screen and in the console.
 */

import type { NamedReading } from '../../../authorityElements/authorityEndpoints'

/**
 * Read a route of the elements.
 * @param fetchFile - how to fetch
 * @param url - the route, its query included
 * @param what - what is read, as the error names it
 * @returns the body
 * @throws {Error} when the server refuses or answers no JSON
 */
async function readJson(fetchFile: typeof fetch, url: string, what: string): Promise<unknown> {
  const response = await fetchFile(url, { credentials: 'include' })
  if (!response.ok) throw new Error(`[CMS] ${what} could not be read (${String(response.status)})`)
  return response.json()
}

/**
 * The territories an element covers in a year — those « Sous l'autorité de » offers.
 * @param api - the API's root
 * @param year - the sheet's year
 * @param fetchFile - how to fetch; the browser's in the page
 * @returns their ids
 * @throws {Error} when the read fails or answers no list
 */
export async function readCovered(
  api: string,
  year: number,
  fetchFile: typeof fetch = fetch
): Promise<number[]> {
  const body = (await readJson(
    fetchFile,
    `${api}/authority-elements/covered?year=${String(year)}`,
    `the territories covered in ${String(year)}`
  )) as { territories?: unknown }
  if (!Array.isArray(body.territories)) throw new Error('[CMS] the territories covered: no list')
  return body.territories as number[]
}

/**
 * The chain of a territory in a year, its territories named.
 * @param api - the API's root
 * @param territory - the territory the city is under
 * @param year - the sheet's year
 * @param locale - the content language its names are read in
 * @param fetchFile - how to fetch; the browser's in the page
 * @returns its readings — two or more when the sources divide
 * @throws {Error} when the read fails or answers no list
 */
export async function readChain(
  api: string,
  territory: number | string,
  year: number,
  locale: string,
  fetchFile: typeof fetch = fetch
): Promise<NamedReading[]> {
  const body = (await readJson(
    fetchFile,
    `${api}/authority-elements/chain?territory=${encodeURIComponent(String(territory))}&year=${String(year)}&locale=${encodeURIComponent(locale)}`,
    `the chain of territory ${String(territory)}`
  )) as { readings?: unknown }
  if (!Array.isArray(body.readings)) throw new Error('[CMS] the chain: no list')
  return body.readings as NamedReading[]
}
