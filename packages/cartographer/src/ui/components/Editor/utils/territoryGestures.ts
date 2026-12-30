import { arrangeSelected, arrangeWords } from '../../../utils/arrange'

import type { MenuResults } from './menuGestures'
import type { CartographerStoreHook } from '../../../../state/store'
import type { EditorMenuGestures, TerritoriesMenuGestures } from '../editorMenusProps'

/**
 * What the territories' menu does (CARTO-795), bound to the store: each command acts on the territory selected **as it stands
 * when it is chosen**, through the same requests as the contextual menu of `{Territories}`. With none selected the copy and
 * the paste are Édition's own — a choice of several copied, territories pasted.
 * @param store - the store
 * @param edit - Édition's copy and paste
 * @param results - where a stacking move says what it did, and in which language
 * @returns the commands
 */
export function territoryGestures(
  store: CartographerStoreHook,
  edit: Pick<EditorMenuGestures, 'onCopy' | 'onPaste'>,
  results: MenuResults
): TerritoriesMenuGestures {
  const onSelected = (command: string, act: (id: string) => void) => () => {
    const { target } = store.getState()
    if (target === null) {
      console.warn(`[Cartographer] ${command} declined: no territory is selected.`)
      return
    }
    act(target)
  }
  return {
    onNew: () => {
      store.getState().openNewTerritory()
    },
    onEdit: onSelected('properties', (id) => {
      store.getState().openTerritoryForm(id)
    }),
    onSync: onSelected('synchronize', (id) => {
      store.getState().openTerritorySync(id)
    }),
    onCopy: () => {
      const { target, askCopy } = store.getState()
      if (target === null) edit.onCopy()
      else askCopy(target, 'all')
    },
    onCopySheet: onSelected('copy sheet', (id) => {
      store.getState().askCopy(id, 'sheet')
    }),
    onPaste: () => {
      const { target, askPaste } = store.getState()
      if (target === null) edit.onPaste()
      else askPaste(target)
    },
    onArrange: (move) => {
      arrangeSelected(store.getState(), move, results.onResult, arrangeWords(results.locale))
    },
    onDelete: () => {
      store.getState().askDeletion()
    },
  }
}
