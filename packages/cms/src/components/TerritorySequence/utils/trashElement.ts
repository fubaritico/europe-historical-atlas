/**
 * Put an element « sous l'autorité de » in the bin (CMS-845), as Payload's own « Supprimer » does: its `deletedAt`
 * written, never a deletion — it is restored from the collection's bin. No React here, so it is exercised with a stub
 * fetch.
 */

/** What putting an element in the bin answers: done, or the sentence to show. */
export type TrashAnswer = { ok: true } | { ok: false; message: string }

/** Said when the CMS's server cannot be reached. */
const SERVER_DOWN =
  'La réponse de l’outil de contribution n’est pas arrivée : rechargez la page pour voir si l’élément y est encore.'

/**
 * The CMS's own words for a refusal.
 * @param body - the answer's body, of no known shape
 * @returns its first error's sentence, or `null` when it gives none
 */
function refusalIn(body: unknown): string | null {
  const errors = (body as { errors?: unknown } | null)?.errors
  const first: unknown = Array.isArray(errors) ? errors[0] : undefined
  const message = (first as { message?: unknown } | null | undefined)?.message
  return typeof message === 'string' ? message : null
}

/**
 * Put an element in the bin.
 * @param element - the element, by id
 * @param now - the time it is put there
 * @param fetchFile - how to fetch; the browser's in the page
 * @returns done, or the sentence to show
 */
export async function trashElement(
  element: number,
  now: Date = new Date(),
  fetchFile: typeof fetch = fetch
): Promise<TrashAnswer> {
  let response: Response
  try {
    response = await fetchFile(`/api/authority-elements/${String(element)}`, {
      method: 'PATCH',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ deletedAt: now.toISOString() }),
    })
  } catch (error: unknown) {
    console.error(`[CMS] element ${String(element)}: the CMS could not be reached`, error)
    return { ok: false, message: SERVER_DOWN }
  }
  if (response.ok) return { ok: true }
  const body: unknown = await response.json().catch(() => null)
  const message = refusalIn(body) ?? `L’élément n’a pas été supprimé (${String(response.status)}).`
  console.error(`[CMS] element ${String(element)} was not put in the bin: ${message}`)
  return { ok: false, message }
}
