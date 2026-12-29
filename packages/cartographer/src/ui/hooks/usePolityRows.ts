import { useMemo } from 'react'

import { polityRows } from '../utils/polityRows'

import type { PolityColourSource } from '../../state/polityColourSource'
import type { CartographerStoreHook } from '../../state/store'
import type { PolityRow } from '../utils/polityRows'

/**
 * The polities of the year open as `{Polities}` lists them (`polityRows`), bound to the store — **computed once per
 * version of the map**, not at each render of the panel that reads them: `{Polities}` and `{Cities}`' filters.
 * @param store - the store the document lives in
 * @param colours - the polities' colours
 * @returns the rows, the same ones until the map changes
 */
export function usePolityRows(
  store: CartographerStoreHook,
  colours: PolityColourSource
): readonly PolityRow[] {
  // Store
  const document = store((state) => state.document)
  // The document is mutated in place: the version is what says a polity was added, drawn or recoloured.
  const version = store((state) => state.version)

  // Derived
  const byId = colours.coloursOf(document, version)

  // Return
  // The colours are made anew at each version of the map (`polityColourSource`): they are the key that says it changed.
  return useMemo(() => polityRows(document, byId), [document, byId])
}
