/**
 * The « sous l'autorité de » elements of an export (`elements.json`, CMS-779) as the chain of territories reads them
 * (`data/territoryChain`) — so a reader of the export climbs a territory's chain by the same rule as the CMS.
 */

import { authorityElementIndex } from './territoryChain'

import type { ContentAuthorityElement } from './contentFormat'
import type { AuthorityElement, AuthorityElementIndex } from './territoryChain'

/**
 * One element of the export, as the chain reads it: its start and end read from its dated stretch — an instant is a
 * start alone, an interval a start and an end entered. Its persons are left out: a bonus the chain never reads, and the
 * export names them, where the chain numbers them.
 * @param element - the element, as `elements.json` holds it
 * @returns the element for the chain
 * @throws {Error} when its id is not a number — the CMS's ids are, and a chain names its elements by them
 */
export function authorityElementOfContent(element: ContentAuthorityElement): AuthorityElement {
  const id = Number(element.id)
  if (!Number.isInteger(id))
    throw new Error(`[core] element "${element.id}": its id is not a number`)
  const { date } = element
  const base = {
    id,
    territory: element.territory,
    nature: element.nature,
    start: date.kind === 'instant' ? date.at : date.from,
    end: date.kind === 'instant' ? null : date.to,
    persons: [],
  }
  if (element.answersTo === 'suzerain') {
    // The schema refuses a suzerain element without its suzerain; a value built by hand may still lack it
    if (element.suzerain === null)
      throw new Error(`[core] element "${element.id}": it answers to a suzerain it does not name`)
    return { ...base, answersTo: 'suzerain', suzerain: element.suzerain }
  }
  return { ...base, answersTo: element.answersTo }
}

/**
 * Every element of the export, as the chain reads them.
 * @param elements - the elements, as `elements.json` holds them
 * @returns them for the chain, in the same order
 * @throws {Error} as {@link authorityElementOfContent}
 */
export function authorityElementsOfContent(
  elements: readonly ContentAuthorityElement[]
): AuthorityElement[] {
  return elements.map(authorityElementOfContent)
}

/**
 * The elements of the export indexed by territory, as the chain reads them — what every reader of `elements.json` climbs.
 * @param elements - the elements, as `elements.json` holds them
 * @returns them by territory
 * @throws {Error} as {@link authorityElementOfContent}
 */
export function indexOfContentElements(
  elements: readonly ContentAuthorityElement[]
): AuthorityElementIndex {
  return authorityElementIndex(authorityElementsOfContent(elements))
}
