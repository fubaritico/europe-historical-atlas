import { isIdentified } from '@europe-historical-atlas/core/data/territoryMatch'

import type { TerritoryIds } from '@europe-historical-atlas/core/data/territoryMatch'

/**
 * How a holder ticked in `{Cities}`' advanced filters is matched to a city's holder (CARTO-591, the dev, 2026-11-28:
 * « il faudrait que le CMS id soit pris en compte si pas de wikidata ID dans tout ce qui nécessite un lien de donnée,
 * partout dans le code »): by **the rule of the verdict and the points' colour**, `core/data/territoryMatch` — Wikidata
 * when both carry an id, the CMS's territory number otherwise. So a key carries both ids, `wd:Q2110|terr:412`, and is
 * read back to be matched by that rule (`tickedHolders`): the comté de Juliers, with no Wikidata id on the map, is
 * ticked by its number, and a box ticked by a Wikidata id alone, before, is still its box.
 */

/** The prefix of a Wikidata id in a key. */
const WIKIDATA = 'wd:'

/** The prefix of a CMS territory number in a key. */
const TERRITORY = 'terr:'

/**
 * The key of a territory, by what it is recognised by.
 * @param ids - its Wikidata id and its CMS number
 * @returns `wd:Q…`, `terr:…` or both joined by `|`; `null` when it carries neither
 */
export function territoryKey(ids: TerritoryIds): string | null {
  if (!isIdentified(ids)) return null
  const parts = [
    ...(ids.wikidata === null ? [] : [`${WIKIDATA}${ids.wikidata}`]),
    ...(ids.territory === undefined ? [] : [`${TERRITORY}${String(ids.territory)}`]),
  ]
  return parts.join('|')
}

/**
 * The ids a key was made of, when it is a territory's ({@link territoryKey}) — a key kept from before CARTO-591, `wd:Q…`
 * alone, reads as well.
 * @param key - a key of the filters
 * @returns the ids, or `null` for a key that names no territory (a name, « Sans détenteur »)
 */
export function keyIds(key: string): TerritoryIds | null {
  let wikidata: string | null = null
  let territory: number | undefined
  for (const part of key.split('|')) {
    if (part.startsWith(WIKIDATA) && part.length > WIKIDATA.length)
      wikidata = part.slice(WIKIDATA.length)
    else if (part.startsWith(TERRITORY) && /^[1-9]\d*$/.test(part.slice(TERRITORY.length)))
      territory = Number(part.slice(TERRITORY.length))
    else return null
  }
  const ids = territory === undefined ? { wikidata } : { wikidata, territory }
  return isIdentified(ids) ? ids : null
}
