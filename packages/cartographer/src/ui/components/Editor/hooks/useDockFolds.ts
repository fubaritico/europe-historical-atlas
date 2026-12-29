import { isFolded } from '../../../../state/panelsSlice'

import type { PanelId } from '../../../../state/panelsSlice'
import type { CartographerStoreHook } from '../../../../state/store'

/** The folds of the dock's panels. */
export interface DockFolds {
  /**
   * Whether a panel is folded, by its id and where it is.
   * @param id - the panel
   * @param place - docked or floating
   * @returns whether it is folded; `null` for a floating panel, which never folds
   */
  foldedOf: (id: PanelId, place: 'docked' | 'floating') => boolean | null
  /**
   * Open a docked panel — a click on its head.
   * @param id - the panel
   */
  open: (id: PanelId) => void
}

/**
 * The fold of each panel (CARTO-336, the dev: one panel open at a time): in the column, the open one — the one chosen,
 * else the column's first —, the others folded on their head, each opened by a click on its head; a floating panel
 * never folds.
 * @param store - the store: the layout, the panel chosen open and its setter
 * @returns each panel's fold, and the gesture that opens one
 */
export function useDockFolds(store: CartographerStoreHook): DockFolds {
  // Store
  const layout = store((state) => state.panelLayout)
  const chosen = store((state) => state.openPanel)

  // Store actions
  const open = store((state) => state.openDockedPanel)

  // Return
  return {
    foldedOf: (id, place) => (place === 'floating' ? null : isFolded(layout, chosen, id)),
    open,
  }
}
