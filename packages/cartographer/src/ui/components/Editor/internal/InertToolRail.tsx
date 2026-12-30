import { ToolRailPanel } from '../../ToolRailPanel'

import { InertInImageMode } from './InertInImageMode'

import type { CartographerStoreHook } from '../../../../state/store'
import type { TerritoryColourSource } from '../../../../state/territoryColourSource'

/**
 * The tool rail, set aside while the reference images are edited (CARTO-697): the tools draw on a map that is not shown.
 * @param props - the store and the territories' colours
 * @param props.store - the store
 * @param props.colours - where the territories' colours come from
 * @returns the rail, inert in that mode
 */
export function InertToolRail({
  store,
  colours,
}: {
  store: CartographerStoreHook
  colours: TerritoryColourSource
}) {
  // Render
  return (
    <InertInImageMode store={store}>
      <ToolRailPanel store={store} colours={colours} />
    </InertInImageMode>
  )
}
