import { APIError } from 'payload'

import { dependencyPeriodOf } from '../fields/dependencyPeriodOf'
import { relationId } from '../fields/relationId'
import { loopThrough, periodsOfBase } from '../periods/periodsOfBase'

import type { StoredPeriod } from '../fields/dependencyPeriodOf'
import type { EventDateFields } from '../fields/historicalDate'
import type { CollectionBeforeChangeHook, PayloadRequest } from 'payload'

/** The words of a nature in a period's name. */
const NATURE_WORDS: Record<string, string> = { effective: 'de fait', homage: 'hommage' }

/**
 * A territory's French name, read for a period's name or a refusal.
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
  return typeof land.name === 'string' && land.name !== '' ? land.name : `n° ${String(id)}`
}

/**
 * The years of a period's date as its name writes them: « 1213 » or « 1213–1488 ».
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
 * Write a period's name at every save, never typed — « duché de Bretagne → royaume de France (de fait, 1213) »,
 * « royaume de France — souverain (987) », « … — inconnu (…) » — and empty the suzerain of a period that names none, so
 * nothing reads it two ways. A period missing its territory or its start is left to those fields' own rules.
 * @param args - Payload's hook arguments
 * @param args.data - the period as it will be saved
 * @param args.req - the request, whose Payload reads the territories
 * @returns the data, with its name
 */
export const writePeriodLabel: CollectionBeforeChangeHook = async ({ data, req }) => {
  const territory = relationId(data.territory)
  const years = yearsOf(data.date as EventDateFields | undefined)
  if (territory === null || years === null) return data
  const below = await territoryName(req, territory)
  const nature = NATURE_WORDS[String(data.nature)] ?? String(data.nature)
  if (data.answersTo === 'sovereign' || data.answersTo === 'unknown') {
    const answer = data.answersTo === 'sovereign' ? 'souverain' : 'inconnu'
    return { ...data, suzerain: null, label: `${below} — ${answer} (${years})` }
  }
  const suzerain = relationId(data.suzerain)
  if (suzerain === null) return data
  const above = await territoryName(req, suzerain)
  return { ...data, label: `${below} → ${above} (${nature}, ${years})` }
}

/**
 * Refuse a period that closes a loop at any year of its life: its territory's chain climbs back to it
 * (the royaume de France under the duché de Bretagne, itself under the royaume de France). Said in the form and in the
 * console (`rules/error-handling.md`: no refusal is silent).
 * @param args - Payload's hook arguments
 * @param args.data - the period as it will be saved
 * @param args.originalDoc - the period before this save, left out of the base read
 * @param args.req - the request, whose Payload reads the periods
 * @returns the data, unchanged
 * @throws {APIError} 400 when the period closes a loop
 */
export const refusePeriodLoop: CollectionBeforeChangeHook = async ({ data, originalDoc, req }) => {
  if (data.answersTo !== 'suzerain') return data
  const own = (originalDoc as { id?: unknown } | undefined)?.id
  // Read as the chain reads it; one it cannot read is left to the fields' own rules, which refuse it
  const period = dependencyPeriodOf({
    ...(data as StoredPeriod),
    id: typeof own === 'number' ? own : -1,
  })
  if (period === null) return data
  const periods = (await periodsOfBase(req)).filter((other) => other.id !== own)
  const loop = loopThrough(periods, period)
  if (loop === null) return data
  const names = await Promise.all(loop.territories.map((id) => territoryName(req, id)))
  console.warn(
    `[CMS] territory-periods: a period of ${String(period.territory)} from ${String(period.start.year)} refused — it closes a loop in ${String(loop.year)}`
  )
  throw new APIError(
    `Cette période ferme une boucle en ${String(loop.year)} : ${names.join(' → ')}. Un territoire ne peut pas relever, même de loin, d’un territoire qui relève de lui.`,
    400,
    undefined,
    true
  )
}
