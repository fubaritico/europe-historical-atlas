import {
  authorityElementIndex,
  elementsInForce,
} from '@europe-historical-atlas/core/data/territoryChain'

import { groupAt } from '../fields/historicalDate'
import { relationId } from '../fields/relationId'

import { authorityElementsOfBase, territoriesCoveredAt } from './authorityElementsOfBase'
import { idsWhere } from './idsWhere'

import type { FilterOptions, PayloadRequest, Validate } from 'payload'

/**
 * The rule of the lists at a date (the dev, 2026-12-22): a list that chooses a territory for a city or a territory at a
 * date — « Sous l’autorité de » on a city's sheet, the suzerain of an element — offers only the territories an element
 * covers at that date. The same rule is held at the save, for a file of `cms:batch` has no list.
 */

/**
 * The start year of the record a field belongs to — a city's sheet or an element, both dated by `date`.
 * @param data - the whole record
 * @returns the year, or `null` before it is typed
 */
export function startYear(data: unknown): number | null {
  if (typeof data !== 'object' || data === null) return null
  const year = groupAt(data as Record<string, unknown>, 'date.start')?.year
  return typeof year === 'number' ? year : null
}

/**
 * Whether a territory has an element in force in a year.
 * @param req - the request, so the read runs in its transaction
 * @param territory - the territory
 * @param year - the year
 * @returns `true` when one is
 */
export async function coveredAt(
  req: PayloadRequest,
  territory: number,
  year: number
): Promise<boolean> {
  // Its own elements are all `elementsInForce` reads: a city's save reads a few rows, not the table
  return (
    elementsInForce(
      authorityElementIndex(await authorityElementsOfBase(req, territory)),
      territory,
      year
    ).length > 0
  )
}

/**
 * The territories a list offers at the record's start year: those an element covers that year. Before the year is typed,
 * every territory — the save then checks the one chosen.
 * @param options - Payload's filter options
 * @param options.data - the record being edited
 * @param options.req - the request
 * @returns the filter
 */
export const territoriesAtStart: FilterOptions = async ({ data, req }) => {
  const year = startYear(data)
  if (year === null) return true
  return idsWhere(
    territoriesCoveredAt(authorityElementIndex(await authorityElementsOfBase(req)), year)
  )
}

/**
 * The territory a city is under at its year, when one is chosen: covered by an element that year — the rule its list
 * follows (CMS-775), held at the save for a file of `cms:batch`. Left empty, the sheet is saved: its territory is not known yet.
 * @param value - the territory chosen
 * @param options - Payload's validation options
 * @param options.data - the whole sheet
 * @param options.req - the request
 * @returns `true`, or the sentence the form shows under the field
 */
export const validateUnderAuthority: Validate = async (value, { data, req }) => {
  const territory = relationId(value)
  const year = startYear(data)
  if (typeof territory !== 'number' || year === null) return true
  if (await coveredAt(req, territory, year)) return true
  return `Aucun élément « sous l’autorité de » de ce territoire ne couvre ${String(year)} : saisissez-le d’abord, sur sa page.`
}
