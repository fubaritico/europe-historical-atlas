import { readPanelLayout, writePanelLayout } from '../persistence/panelLayoutStorage'

import { PANEL_IDS } from './panelsSlice'

import type { CartographerStoreHook } from './store'
import type { PageStorage } from '../persistence/guardedStorage'

/**
 * Keep the panels where the author left them (CARTO-342): put back in the store at opening, written at each change of
 * the layout. Nothing kept, or a layout that cannot be read — said in the console by `readPanelLayout` — opens on the
 * default one.
 * @param store - the store the layout lives in
 * @param storage - the page's storage, guarded
 * @returns the unsubscription
 */
export function keepPanelLayout(store: CartographerStoreHook, storage: PageStorage): () => void {
  const kept = readPanelLayout(storage, PANEL_IDS)
  if (kept !== null) store.getState().setPanelLayout(kept)
  return store.subscribe(
    (state) => state.panelLayout,
    (layout) => {
      writePanelLayout(storage, layout)
    }
  )
}
