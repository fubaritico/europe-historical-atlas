import { useCmsChannel } from '../../hooks/useCmsChannel'

import { OpenSync } from './internal/OpenSync'

import type { CartographerStoreHook } from '../../../state/store'
import type { WikidataSource } from '../../../wikidata/wikidataSource'

/**
 * « Synchronize territory » (CARTO-794; the dev's mockup, 2026-12-23): a polity of the map and its territory of the CMS, side
 * by side, the value picked for each field written on both. Open while the store names a polity to synchronise; nothing
 * online, where the chrome reaches no CMS.
 * @param props - the store and Wikidata
 * @param props.store - the store
 * @param props.wikidata - where Wikidata is read from
 * @returns the dialogue, or nothing
 */
export function SyncPolityDialog({
  store,
  wikidata,
}: {
  store: CartographerStoreHook
  wikidata: WikidataSource
}) {
  // Store
  const asked = store((state) => state.politySync)
  // Read so an undo that takes the polity away closes the dialogue
  store((state) => state.version)

  // Store actions
  const close = store((state) => state.closePolitySync)

  // Context
  const channel = useCmsChannel()

  // Derived
  const polity = store.getState().document.polities.find(({ id }) => id === asked)

  // Render
  if (polity === undefined || channel.mode === 'online') return null
  return (
    <OpenSync
      key={polity.id}
      store={store}
      channel={channel}
      polity={polity}
      wikidata={wikidata}
      onClose={close}
    />
  )
}
