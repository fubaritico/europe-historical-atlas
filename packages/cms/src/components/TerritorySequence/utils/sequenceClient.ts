/**
 * The territory page's reads (CMS-777): its elements « sous l'autorité de », and the cities under its authority, from the
 * CMS's own REST API. No React here, so it is exercised with a stub fetch. A read that fails is said on screen and in
 * the console (`rules/error-handling.md`), never shown as an empty sequence.
 */

import type { SequenceElement } from './sequenceLanes'

/** An element as the list shows it: the frieze's part, and its name. */
export interface ListedElement extends SequenceElement {
  /** Its name, written by the CMS: « duché de Bretagne → royaume de France (de fait, 1213) ». */
  readonly label: string
  /** How many persons it names, as a bonus. */
  readonly persons: number
}

/** A city's sheet under the territory. */
export interface CityUnder {
  /** The sheet. */
  readonly id: number
  /** Its title, written by the CMS: « Nantes — 1400 ». */
  readonly title: string
  /** The year it starts. */
  readonly year: number | null
}

/** What a read answers: its rows, or the sentence to show. */
export type ReadAnswer<T> = { ok: true; rows: T[] } | { ok: false; message: string }

/** What the read of a territory's elements answers: those it can show, and the ids of those it cannot. */
export type ElementsAnswer =
  { ok: true; rows: ListedElement[]; unreadable: number[] } | { ok: false; message: string }

/** The answers an element may give, and its natures — the collection's own options. */
const ANSWERS: readonly unknown[] = ['suzerain', 'sovereign', 'unknown']
const NATURES: readonly unknown[] = ['effective', 'homage']

/** Said when the CMS's server cannot be reached. */
const SERVER_DOWN = 'L’outil de contribution ne répond pas : rechargez la page.'

/** A document as the REST API answers it, loosely. */
type Doc = Record<string, unknown>

/**
 * Read a list of documents.
 * @param url - the API's address, its query included
 * @param what - what is read, for the console and the sentence
 * @param fetchFile - how to fetch
 * @returns the documents, or the sentence to show
 */
async function readDocs(
  url: string,
  what: string,
  fetchFile: typeof fetch
): Promise<ReadAnswer<Doc>> {
  let response: Response
  try {
    response = await fetchFile(url, { credentials: 'include' })
  } catch (error: unknown) {
    console.error(`[CMS] ${what} could not be read`, error)
    return { ok: false, message: SERVER_DOWN }
  }
  const body: unknown = await response.json().catch(() => null)
  const docs = typeof body === 'object' && body !== null && 'docs' in body ? body.docs : undefined
  if (response.ok && Array.isArray(docs)) return { ok: true, rows: docs as Doc[] }
  console.error(`[CMS] ${what}: unexpected answer (${String(response.status)})`)
  return {
    ok: false,
    message: `Lecture impossible (${String(response.status)}) : rechargez la page.`,
  }
}

/**
 * A year of a stored date group.
 * @param date - the group
 * @param end - `start` or `end`
 * @returns the year, or `null`
 */
function yearAt(date: unknown, end: 'start' | 'end'): number | null {
  const at = (date as Record<string, { year?: unknown } | undefined> | null | undefined)?.[end]
  return typeof at?.year === 'number' ? at.year : null
}

/**
 * An element as the list reads it, or `null` for one the CMS answered without its start, or with an answer or a nature
 * the collection does not offer — never read as another: the form refuses such an element, so one here is a defect.
 * @param doc - the document
 * @returns the element
 */
function elementOf(doc: Doc): ListedElement | null {
  const start = yearAt(doc.date, 'start')
  if (typeof doc.id !== 'number' || start === null) return null
  if (!ANSWERS.includes(doc.answersTo) || !NATURES.includes(doc.nature)) return null
  const suzerain = doc.suzerain as { name?: unknown } | null | undefined
  return {
    id: doc.id,
    label: typeof doc.label === 'string' ? doc.label : `n° ${String(doc.id)}`,
    answersTo: doc.answersTo as ListedElement['answersTo'],
    suzerainName: typeof suzerain?.name === 'string' ? suzerain.name : null,
    nature: doc.nature as ListedElement['nature'],
    start,
    end: yearAt(doc.date, 'end'),
    ...(doc.proposed === true ? { proposed: true } : {}),
    persons: Array.isArray(doc.persons) ? doc.persons.length : 0,
  }
}

/**
 * The elements « sous l'autorité de » of a territory.
 * @param territory - the territory, by id
 * @param fetchFile - how to fetch; the browser's in the page
 * @returns its elements by start and the ids of those it cannot read, or the sentence to show
 */
export async function readElements(
  territory: number | string,
  fetchFile: typeof fetch = fetch
): Promise<ElementsAnswer> {
  const query = `where[territory][equals]=${encodeURIComponent(String(territory))}&depth=1&pagination=false&sort=date.start.year`
  const answer = await readDocs(
    `/api/authority-elements?${query}`,
    'the elements of a territory',
    fetchFile
  )
  if (!answer.ok) return answer
  const rows: ListedElement[] = []
  const unreadable: number[] = []
  for (const doc of answer.rows) {
    const element = elementOf(doc)
    if (element !== null) rows.push(element)
    else unreadable.push(Number(doc.id))
  }
  if (unreadable.length > 0)
    console.error(
      `[CMS] element(s) ${unreadable.join(', ')} of territory ${String(territory)} cannot be read: not shown`
    )
  return { ok: true, rows, unreadable }
}

/**
 * The cities' sheets under a territory's authority.
 * @param territory - the territory, by id
 * @param fetchFile - how to fetch; the browser's in the page
 * @returns the sheets by year, or the sentence to show
 */
export async function readCitiesUnder(
  territory: number | string,
  fetchFile: typeof fetch = fetch
): Promise<ReadAnswer<CityUnder>> {
  const query = `where[underAuthorityOf][equals]=${encodeURIComponent(String(territory))}&depth=0&pagination=false&sort=date.start.year&select[title]=true&select[date]=true`
  const answer = await readDocs(
    `/api/place-periods?${query}`,
    'the cities under a territory',
    fetchFile
  )
  if (!answer.ok) return answer
  return {
    ok: true,
    rows: answer.rows.map((doc) => ({
      id: Number(doc.id),
      title: typeof doc.title === 'string' ? doc.title : `n° ${String(doc.id)}`,
      year: yearAt(doc.date, 'start'),
    })),
  }
}
