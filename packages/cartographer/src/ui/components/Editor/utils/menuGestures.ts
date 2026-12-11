import type { HistoryRelay } from '../../../../canvas/history/historyRelay'
import type { CartographerStoreHook } from '../../../../state/store'

/** The commands of the menus that the component itself answers: the history, and two choices of the author. */
export interface MenuGestures {
  /** Undo, gesture first. */
  onUndo: () => void
  /** Redo, gesture first. */
  onRedo: () => void
  /** Tick or untick the autosave copies. */
  onToggleAutosaveCopies: () => void
  /** Enter or leave the mode of the reference images. */
  onToggleImageMode: () => void
}

/**
 * What the menus' own commands do, bound to the store and the canvas's history. Entering the images' mode puts the hand
 * in hand — a press then draws nothing — and leaving it keeps the hand (CARTO-697).
 * @param store - the store
 * @param history - the canvas's undo and redo, gesture first — never `store.undo()` straight (ARCH-101)
 * @returns the four commands
 */
export function menuGestures(store: CartographerStoreHook, history: HistoryRelay): MenuGestures {
  // Return
  return {
    onUndo: () => {
      history.run('undo')
    },
    onRedo: () => {
      history.run('redo')
    },
    onToggleAutosaveCopies: () => {
      store.getState().setKeepAutosaveCopies(!store.getState().keepAutosaveCopies)
    },
    onToggleImageMode: () => {
      const state = store.getState()
      if (!state.imageMode) state.selectTool('navigate')
      state.setImageMode(!state.imageMode)
    },
  }
}
