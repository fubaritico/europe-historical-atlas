import { isFolded } from '../../../../state/panelsSlice'

import type { PanelId } from '../../../../state/panelsSlice'
import type { CartographerStoreHook } from '../../../../state/store'
import type { PanelFold } from '../../../utils/panelFold'

/** The folds of the dock's panels. */
export interface DockFolds {
  /**
   * A panel's fold, by its id and where it is.
   * @param id - the panel
   * @param place - docked or floating
   * @returns whether it is folded and how it opens; `null` for a floating panel, which never folds
   */
  foldOf: (id: PanelId, place: 'docked' | 'floating') => PanelFold | null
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
    foldOf: (id, place) =>
      place === 'floating'
        ? null
        : {
            folded: isFolded(layout, chosen, id),
            open: () => {
              open(id)
            },
          },
    open,
  }
}
