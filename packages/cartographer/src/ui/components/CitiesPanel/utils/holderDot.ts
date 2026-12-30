import { isIdentified } from '@europe-historical-atlas/core/data/territoryMatch'

import { holderColour, territoryCarrying } from '../../../../canvas/paint/scene'

import type { CityHolder } from '../../../../state/citiesSlice'
import type { CitiesPanelMessageKey } from '../i18n'
import type { YearDocument } from '@europe-historical-atlas/core/data/yearDocument'

/**
 * The dot of a city's row in `{Cities}` (CARTO-367, the dev, 2026-11-07): the colour of the territory holding it by the
 * sources — the same as its point on the canvas (`holderColour`) — and what its bubble says on hover.
 */

/** What the dot shows and says. */
export interface HolderDot {
  /** The holder's colour on the map, or `null` for a hollow ring: no holder entered, or none of the map carries it. */
  readonly colour: string | null
  /** The bubble's message. */
  readonly key: CitiesPanelMessageKey
  /** Its values. */
  readonly values: Readonly<Record<string, string>>
}

/**
 * The dot of one city: its holder by the sources, looked up in the map as the verdict does — Wikidata, the CMS
 * territory's number where one lacks an id (CARTO-591) — and its direct
 * suzerain read in the map's registry — the first tier only.
 * @param document - the year open
 * @param colours - each territory's colour, by id
 * @param holder - the city's holder by the sources, or `null` while not entered
 * @returns the colour and the bubble's message
 */
export function holderDot(
  document: YearDocument,
  colours: ReadonlyMap<string, string>,
  holder: CityHolder | null
): HolderDot {
  if (holder === null) return { colour: null, key: 'dotNotEntered', values: {} }
  if (!isIdentified(holder))
    return { colour: null, key: 'noWikidata', values: { name: holder.name } }
  const territory = territoryCarrying(document, holder)
  if (territory === undefined)
    return { colour: null, key: 'dotOffMap', values: { name: holder.name } }
  const colour = holderColour(colours, territory.id)
  if (territory.suzerain === null)
    return { colour, key: 'dotHolder', values: { name: territory.name } }
  const suzerainId = territory.suzerain
  const suzerain = document.territories.find((each) => each.id === suzerainId)
  // A suzerain the registry lacks is a fault `documentFaults` already reports: its id stands in, visibly an id rather
  // than a plausible name — as `cityVerdict` and `featureUnder` do.
  return {
    colour,
    key: 'dotVassal',
    values: { name: territory.name, suzerain: suzerain?.name ?? suzerainId },
  }
}
