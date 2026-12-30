import { useCmsChannel } from '../../hooks/useCmsChannel'

import { OpenSync } from './internal/OpenSync'

import type { CartographerStoreHook } from '../../../state/store'
import type { WikidataSource } from '../../../wikidata/wikidataSource'

/**
 * « Synchronize record » (CARTO-794; the dev's mockup, 2026-12-23): a territory of the map and its record of the CMS, side
 * by side, the value picked for each field written on both. Open while the store names a territory to synchronise; nothing
 * online, where the chrome reaches no CMS.
 * @param props - the store and Wikidata
 * @param props.store - the store
 * @param props.wikidata - where Wikidata is read from
 * @returns the dialogue, or nothing
 */
export function SyncTerritoryDialog({
  store,
  wikidata,
}: {
  store: CartographerStoreHook
  wikidata: WikidataSource
}) {
  // Store
  const asked = store((state) => state.territorySync)
  // Read so an undo that takes the territory away closes the dialogue
  store((state) => state.version)

  // Store actions
  const close = store((state) => state.closeTerritorySync)

  // Context
  const channel = useCmsChannel()

  // Derived
  const territory = store.getState().document.territories.find(({ id }) => id === asked)

  // Render
  if (territory === undefined || channel.mode === 'online') return null
  return (
    <OpenSync
      key={territory.id}
      store={store}
      channel={channel}
      territory={territory}
      wikidata={wikidata}
      onClose={close}
    />
  )
}
