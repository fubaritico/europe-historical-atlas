import { keepAutosaveCopies } from './keepAutosaveCopies'
import { keepCityFilters } from './keepCityFilters'
import { keepListView } from './keepListView'
import { keepPanelLayout } from './keepPanelLayout'
import { keepView } from './keepView'

import type { CartographerStoreHook } from './store'
import type { ViewStorage } from '../persistence/carriedView'
import type { PageStorage } from '../persistence/guardedStorage'

/** Where the author's choices are kept: the page's storage for what outlives the tab, the tab's for the view. */
export interface ChoiceStorages {
  /** The page's storage, guarded — `localStorage`. */
  page: PageStorage
  /** The tab's storage — `sessionStorage`. */
  tab: ViewStorage
}

/**
 * Keep these choices of the author from one session to the next, in one call of the composition root: the panels'
 * layout (CARTO-342), the cities' filters (CARTO-371), what the lists show (CARTO-427), the view (CARTO-427, the tab's), and the autosave copies on or off (the
 * dev, 2026-11-28). Each keeper is tested alone; this only gathers them.
 * @param store - the store the choices live in
 * @param storages - the page's storage and the tab's
 * @returns one unsubscription for them all
 */
export function keepAuthorChoices(
  store: CartographerStoreHook,
  storages: ChoiceStorages
): () => void {
  const stops = [
    keepCityFilters(store, storages.page),
    keepListView(store, storages.page),
    keepView(store, storages.tab),
    keepAutosaveCopies(store, storages.page),
    keepPanelLayout(store, storages.page),
  ]
  return () => {
    for (const stop of stops) stop()
  }
}
