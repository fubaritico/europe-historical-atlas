import {
  authorityElementIndex,
  elementsInForce,
  lastYearInForce,
  territoryChain,
  territoryPaths,
} from '@europe-historical-atlas/core/data/territoryChain'

import { authorityElementOf } from '../fields/authorityElementOf'

import type { StoredElement } from '../fields/authorityElementOf'
import type {
  AuthorityElement,
  AuthorityElementIndex,
  ElementYears,
} from '@europe-historical-atlas/core/data/territoryChain'
import type { PayloadRequest } from 'payload'

/**
 * The “under the authority of” elements of the base as `core` reads them (CMS-775) — what the lists of « Sous l’autorité de » and of an
 * element's suzerain are filtered by, and what the refusal of a loop reads. Read whole: a few thousand short records.
 */

/**
 * Every “under the authority of” element of the base out of the bin, read for the chain.
 * @param req - the request, so the read runs in its transaction — a command outside a request hands `{ payload }`
 * @param territory - one territory's elements only, when given — what a check of one territory needs (review ARCH-002)
 * @returns the elements, those that cannot be read left out (`authorityElementOf`)
 */
export async function authorityElementsOfBase(
  req: Pick<PayloadRequest, 'payload'> & Partial<PayloadRequest>,
  territory?: number
): Promise<AuthorityElement[]> {
  const { docs } = await req.payload.find({
    collection: 'authority-elements',
    ...(territory === undefined ? {} : { where: { territory: { equals: territory } } }),
    depth: 0,
    pagination: false,
    req,
  })
  return (docs as StoredElement[])
    .map(authorityElementOf)
    .filter((element): element is AuthorityElement => element !== null)
}

/**
 * The territories an element is in force for in a year — the ones a list at that date may offer: a territory sovereign,
 * under a suzerain or « unknown » that year, never one in a gap or before its first element.
 * @param index - the elements, by territory
 * @param year - the year
 * @returns their numbers
 */
export function territoriesCoveredAt(index: AuthorityElementIndex, year: number): number[] {
  return [...index.keys()].filter((territory) => elementsInForce(index, territory, year).length > 0)
}

/** A loop an element would close: the year it is first closed, and its territories, the element's own first and last. */
export interface ElementLoop {
  /** The first year the loop holds. */
  readonly year: number
  /** Its territories, from the element's territory up and back to it. */
  readonly territories: readonly number[]
}

/**
 * An element by its years, for the rule of its end.
 * @param element - the element
 * @returns its nature, start year and end year, and whether a map proposed it
 */
function yearsOf(element: AuthorityElement): ElementYears {
  return {
    nature: element.nature,
    start: element.start.year,
    end: element.end?.year ?? null,
    proposed: element.proposed === true,
  }
}

/**
 * The years an element's chain may change over its life: its start, and every year another element starts or ends after
 * an end, until the element's own end — its end entered, else the next start of its territory and nature.
 * @param elements - the elements of the base, without the one being saved
 * @param element - the element being saved
 * @returns the years, ascending
 */
function changeYears(elements: readonly AuthorityElement[], element: AuthorityElement): number[] {
  const start = element.start.year
  const last =
    lastYearInForce(
      yearsOf(element),
      elements.filter((other) => other.territory === element.territory).map(yearsOf)
    ) ?? Infinity
  const years = new Set([start])
  for (const other of elements) {
    if (other.start.year > start && other.start.year <= last) years.add(other.start.year)
    if (other.end !== null && other.end.year + 1 > start && other.end.year + 1 <= last)
      years.add(other.end.year + 1)
  }
  return [...years].sort((a, b) => a - b)
}

/**
 * Whether an element would close a loop at any year of its life: its territory's chain, the element counted in, climbs
 * back to it (the royaume de France under the duché de Bretagne, itself under the royaume de France) — however the
 * elements were entered, the later one first or not.
 * @param elements - the elements of the base, without the one being saved
 * @param element - the element being saved
 * @returns the first loop it closes, or `null` when there is none
 */
export function loopThrough(
  elements: readonly AuthorityElement[],
  element: AuthorityElement
): ElementLoop | null {
  if (element.answersTo === 'suzerain' && element.suzerain === element.territory)
    return { year: element.start.year, territories: [element.territory, element.territory] }
  const index = authorityElementIndex([...elements, element])
  for (const year of changeYears(elements, element)) {
    const loop = territoryPaths(territoryChain(index, element.territory, year)).find(
      (path) => path.end === 'loop' && path.territories.at(-1) === element.territory
    )
    if (loop !== undefined) return { year, territories: loop.territories }
  }
  return null
}
