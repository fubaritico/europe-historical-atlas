/**
 * The territory each territory answers to in a year (CARTO-736): what the Cartographer's « Importer des pays » lays the
 * territories of the CMS out by, each vassal under its suzerain, and what an imported territory's suzerain is.
 *
 * Read from the « sous l'autorité de » elements (CMS-779, epic CMS-772) by the rule of the chain of territories
 * (`data/territoryChain.elementsInForce`): the effective elements in force that year, else the homages in force. **An
 * independent territory is independent**: an element in force saying it is sovereign sets it at the top, whatever else
 * is read of it. **Two readings are kept, never one chosen**: a territory two elements of the same start put under two
 * suzerains gets both, and the reader of the result decides what to show.
 */

import { indexOfContentElements } from '../data/contentElements'
import { elementsInForce } from '../data/territoryChain'

import type { ContentAuthorityElement } from '../data/contentFormat'

/**
 * The suzerain territories of each territory in a year.
 * @param elements - every « sous l'autorité de » element of the base (`elements.json`)
 * @param year - the year
 * @returns by territory number, the numbers of the territories it answers to that year, ascending; absent for a
 *   territory nothing in force puts under another, for one sovereign that year, and for one of unknown dependence; an
 *   element under its own territory gives nothing
 */
export function territorySuzerains(
  elements: readonly ContentAuthorityElement[],
  year: number
): Map<number, number[]> {
  const index = indexOfContentElements(elements)
  const out = new Map<number, number[]>()
  for (const territory of index.keys()) {
    const inForce = elementsInForce(index, territory, year)
    if (inForce.some(({ answersTo }) => answersTo === 'sovereign')) continue
    const above = new Set<number>()
    for (const element of inForce)
      if (element.answersTo === 'suzerain' && element.suzerain !== territory)
        above.add(element.suzerain)
    if (above.size > 0)
      out.set(
        territory,
        [...above].sort((a, b) => a - b)
      )
  }
  return out
}
