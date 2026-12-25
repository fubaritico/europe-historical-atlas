import { APIError } from 'payload'

import { authorityElementsOfBase, loopThrough } from '../authorityElements/authorityElementsOfBase'
import { authorityElementOf } from '../fields/authorityElementOf'
import { relationId } from '../fields/relationId'

import type { StoredElement } from '../fields/authorityElementOf'
import type { EventDateFields } from '../fields/historicalDate'
import type { CollectionBeforeChangeHook, PayloadRequest } from 'payload'

/** The words of a nature in an element's name. */
const NATURE_WORDS: Record<string, string> = { effective: 'de fait', homage: 'hommage' }

/**
 * A territory's CMS name — its dates tell it from its namesakes (CMS-804) —, read for an element's name or a refusal.
 * @param req - the request, so the read runs in its transaction
 * @param id - the territory
 * @returns its name, or its number when it has none
 */
async function territoryName(req: PayloadRequest, id: number | string): Promise<string> {
  const land = await req.payload.findByID({
    collection: 'territories',
    id,
    depth: 0,
    locale: 'fr',
    req,
  })
  // `||`: an empty text names nothing, no more than a missing one
  // eslint-disable-next-line @typescript-eslint/prefer-nullish-coalescing
  return land.cmsName || land.name || `n° ${String(id)}`
}

/**
 * The years of an element's date as its name writes them: « 1213 » or « 1213–1488 ».
 * @param date - its date group
 * @returns the years, or `null` without a start year
 */
function yearsOf(date: EventDateFields | undefined): string | null {
  const start = date?.start?.year
  if (typeof start !== 'number') return null
  const end = date?.end?.year
  return typeof end === 'number' ? `${String(start)}–${String(end)}` : String(start)
}

/**
 * Write an element's name at every save, never typed — « duché de Bretagne → royaume de France (de fait, 1213) »,
 * « royaume de France — souverain (987) », « … — inconnu (…) » — and empty the suzerain of an element that names none, so
 * nothing reads it two ways. An element missing its territory or its start is left to those fields' own rules.
 * @param args - Payload's hook arguments
 * @param args.data - the element as it will be saved
 * @param args.req - the request, whose Payload reads the territories
 * @returns the data, with its name
 */
export const writeElementLabel: CollectionBeforeChangeHook = async ({ data, req }) => {
  const territory = relationId(data.territory)
  const years = yearsOf(data.date as EventDateFields | undefined)
  if (territory === null || years === null) return data
  const below = await territoryName(req, territory)
  const nature = NATURE_WORDS[String(data.nature)] ?? String(data.nature)
  // CARTO-794: drawn on a map, read in no source yet
  const proposed = data.proposed === true ? ', proposé' : ''
  if (data.answersTo === 'sovereign' || data.answersTo === 'unknown') {
    const answer = data.answersTo === 'sovereign' ? 'souverain' : 'inconnu'
    return { ...data, suzerain: null, label: `${below} — ${answer} (${years}${proposed})` }
  }
  const suzerain = relationId(data.suzerain)
  if (suzerain === null) return data
  const above = await territoryName(req, suzerain)
  return { ...data, label: `${below} → ${above} (${nature}, ${years}${proposed})` }
}

/**
 * Refuse an element that closes a loop at any year of its life: its territory's chain climbs back to it
 * (the royaume de France under the duché de Bretagne, itself under the royaume de France). Said in the form and in the
 * console (`rules/error-handling.md`: no refusal is silent).
 * @param args - Payload's hook arguments
 * @param args.data - the element as it will be saved
 * @param args.originalDoc - the element before this save, left out of the base read
 * @param args.req - the request, whose Payload reads the elements
 * @returns the data, unchanged
 * @throws {APIError} 400 when the element closes a loop
 */
export const refuseElementLoop: CollectionBeforeChangeHook = async ({ data, originalDoc, req }) => {
  if (data.answersTo !== 'suzerain') return data
  const own = (originalDoc as { id?: unknown } | undefined)?.id
  // Read as the chain reads it; one it cannot read is left to the fields' own rules, which refuse it
  const element = authorityElementOf({
    ...(data as StoredElement),
    id: typeof own === 'number' ? own : -1,
  })
  if (element === null) return data
  const elements = (await authorityElementsOfBase(req)).filter((other) => other.id !== own)
  const loop = loopThrough(elements, element)
  if (loop === null) return data
  const names = await Promise.all(loop.territories.map((id) => territoryName(req, id)))
  console.warn(
    `[CMS] authority-elements: an element of ${String(element.territory)} from ${String(element.start.year)} refused — it closes a loop in ${String(loop.year)}`
  )
  throw new APIError(
    `Cet élément ferme une boucle en ${String(loop.year)} : ${names.join(' → ')}. Un territoire ne peut pas relever, même de loin, d’un territoire qui relève de lui.`,
    400,
    undefined,
    true
  )
}
