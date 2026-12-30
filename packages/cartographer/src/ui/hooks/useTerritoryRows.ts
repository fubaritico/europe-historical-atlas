import { useMemo } from 'react'

import { territoryRows } from '../utils/territoryRows'

import type { CartographerStoreHook } from '../../state/store'
import type { TerritoryColourSource } from '../../state/territoryColourSource'
import type { TerritoryRow } from '../utils/territoryRows'

/**
 * The territories of the year open as `{Territories}` lists them (`territoryRows`), bound to the store — **computed once per
 * version of the map**, not at each render of the panel that reads them: `{Territories}` and `{Cities}`' filters.
 * @param store - the store the document lives in
 * @param colours - the territories' colours
 * @returns the rows, the same ones until the map changes
 */
export function useTerritoryRows(
  store: CartographerStoreHook,
  colours: TerritoryColourSource
): readonly TerritoryRow[] {
  // Store
  const document = store((state) => state.document)
  // The document is mutated in place: the version is what says a territory was added, drawn or recoloured.
  const version = store((state) => state.version)

  // Derived
  const byId = colours.coloursOf(document, version)

  // Return
  // The colours are made anew at each version of the map (`territoryColourSource`): they are the key that says it changed.
  return useMemo(() => territoryRows(document, byId), [document, byId])
}
