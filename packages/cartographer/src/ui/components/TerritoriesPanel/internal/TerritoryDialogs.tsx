import { flushSync } from 'react-dom'

import { SyncMapDialog } from '../../SyncMapDialog'
import { SyncTerritoryDialog } from '../../SyncTerritoryDialog'
import { useTerritoryDeletion } from '../hooks/useTerritoryDeletion'
import { useTerritoryForm } from '../hooks/useTerritoryForm'
import { focusTerritoryList } from '../utils/focusTerritoryList'

import { EditDialog } from './EditDialog'
import { TerritoryDeleteDialog } from './TerritoryDeleteDialog'
import { TerritoryDialog } from './TerritoryDialog'

import type { CartographerStoreHook } from '../../../../state/store'
import type { WikidataSource } from '../../../../wikidata/wikidataSource'

/** What the dialogues need. */
export interface TerritoryDialogsProps {
  /** The store the territories live in, and where each dialogue is asked for. */
  store: CartographerStoreHook
  /** Say what a command did, in the status bar's result zone. */
  onResult: (message: string) => void
  /** Where the territory form reads Wikidata from. */
  wikidata: WikidataSource
}

/**
 * The dialogues about the territories — a new one, its properties, its synchronisation with the CMS and the whole map's, its
 * deletion — asked
 * for through the store, by `{Territories}`, by the map's double-click and by the menu at the top (CARTO-795).
 *
 * **Beside the panel, never inside it**: a panel folded on its head hides its body and drops its foot, and a dialogue in
 * there would open unseen while holding the whole page.
 * @param props - the store, the result sink and Wikidata
 * @param props.store - the store the territories live in
 * @param props.onResult - says what a command did
 * @param props.wikidata - where the territory form reads Wikidata from
 * @returns the dialogues, each shown when it is asked for
 */
export function TerritoryDialogs({ store, onResult, wikidata }: TerritoryDialogsProps) {
  // Store
  const { open, opening } = store((state) => state.newTerritory)

  // Store actions
  const closeNew = store((state) => state.closeNewTerritory)

  // State
  const form = useTerritoryForm(store)
  const { pending, cancelDeletion, confirmDeletion } = useTerritoryDeletion(
    store,
    onResult,
    focusTerritoryList
  )

  // Handlers
  const handleEdited = () => {
    // Out of the page first: while it is open, the browser lets nothing behind it take the focus.
    flushSync(form.close)
    // A dialogue unmounted rather than closed gives the focus back to nothing
    focusTerritoryList()
  }

  // Render
  return (
    <>
      <TerritoryDialog
        key={opening}
        store={store}
        editing={null}
        isOpen={open}
        onClose={closeNew}
        wikidata={wikidata}
      />
      <EditDialog store={store} edited={form.edited} onEdited={handleEdited} wikidata={wikidata} />
      <SyncTerritoryDialog store={store} wikidata={wikidata} />
      <SyncMapDialog store={store} />
      <TerritoryDeleteDialog
        pending={pending}
        onConfirm={confirmDeletion}
        onCancel={cancelDeletion}
      />
    </>
  )
}
