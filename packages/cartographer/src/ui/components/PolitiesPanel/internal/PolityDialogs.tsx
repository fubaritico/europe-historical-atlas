import { flushSync } from 'react-dom'

import { SyncMapDialog } from '../../SyncMapDialog'
import { SyncPolityDialog } from '../../SyncPolityDialog'
import { usePolityDeletion } from '../hooks/usePolityDeletion'
import { usePolityForm } from '../hooks/usePolityForm'
import { focusPolityList } from '../utils/focusPolityList'

import { EditDialog } from './EditDialog'
import { PolityDeleteDialog } from './PolityDeleteDialog'
import { PolityDialog } from './PolityDialog'

import type { CartographerStoreHook } from '../../../../state/store'
import type { WikidataSource } from '../../../../wikidata/wikidataSource'

/** What the dialogues need. */
export interface PolityDialogsProps {
  /** The store the polities live in, and where each dialogue is asked for. */
  store: CartographerStoreHook
  /** Say what a command did, in the status bar's result zone. */
  onResult: (message: string) => void
  /** Where the polity form reads Wikidata from. */
  wikidata: WikidataSource
}

/**
 * The dialogues about the polities — a new one, its properties, its synchronisation with the CMS and the whole map's, its
 * deletion — asked
 * for through the store, by `{Polities}`, by the map's double-click and by the menu at the top (CARTO-795).
 *
 * **Beside the panel, never inside it**: a panel folded on its head hides its body and drops its foot, and a dialogue in
 * there would open unseen while holding the whole page.
 * @param props - the store, the result sink and Wikidata
 * @param props.store - the store the polities live in
 * @param props.onResult - says what a command did
 * @param props.wikidata - where the polity form reads Wikidata from
 * @returns the dialogues, each shown when it is asked for
 */
export function PolityDialogs({ store, onResult, wikidata }: PolityDialogsProps) {
  // Store
  const { open, opening } = store((state) => state.newPolity)

  // Store actions
  const closeNew = store((state) => state.closeNewPolity)

  // State
  const form = usePolityForm(store)
  const { pending, cancelDeletion, confirmDeletion } = usePolityDeletion(
    store,
    onResult,
    focusPolityList
  )

  // Handlers
  const handleEdited = () => {
    // Out of the page first: while it is open, the browser lets nothing behind it take the focus.
    flushSync(form.close)
    // A dialogue unmounted rather than closed gives the focus back to nothing
    focusPolityList()
  }

  // Render
  return (
    <>
      <PolityDialog
        key={opening}
        store={store}
        editing={null}
        isOpen={open}
        onClose={closeNew}
        wikidata={wikidata}
      />
      <EditDialog store={store} edited={form.edited} onEdited={handleEdited} wikidata={wikidata} />
      <SyncPolityDialog store={store} wikidata={wikidata} />
      <SyncMapDialog store={store} />
      <PolityDeleteDialog pending={pending} onConfirm={confirmDeletion} onCancel={cancelDeletion} />
    </>
  )
}
