import { useMemo } from 'react'

import { holderDotsOf } from '../utils/holderDotsOf'

import type { CityMark } from '../../../../state/citiesSlice'
import type { CartographerStoreHook } from '../../../../state/store'
import type { TerritoryColourSource } from '../../../../state/territoryColourSource'
import type { HolderDot } from '../utils/holderDot'

/**
 * A city's dot in `{Cities}` (CARTO-367), bound to the store: its holder's colour and its bubble, read anew at each
 * version of the map, as the verdicts are, so a territory recoloured or made a vassal shows at once. A function rather than a table:
 * every row gets its dot, with no city that could be missing from it. **One dot per holder, kept while the map and
 * its colours are the same** (CARTO-485, `holderDotsOf`), so a row is handed the very dot of its last render.
 * @param store - the store the document lives in
 * @param colours - the territories' colours — the canvas reads the same source, so the dot is the point's colour
 * @returns a city's dot
 */
export function useHolderDots(
  store: CartographerStoreHook,
  colours: TerritoryColourSource
): (city: CityMark) => HolderDot {
  // Store
  const document = store((state) => state.document)
  // The document is mutated in place: the version is what says a territory was recoloured.
  const version = store((state) => state.version)

  // Derived
  const byId = colours.coloursOf(document, version)

  // Return
  // The colours are made anew at each version of the map (`territoryColourSource`): they are the key that says it changed,
  // the document itself being edited in place.
  return useMemo(() => holderDotsOf(document, byId), [document, byId])
}
