import { arrangeWords } from '../../../utils/arrange'
import { arrangeSelectedImage, toggleImageLock } from '../../../utils/arrangeImage'

import { switchImageMode } from './imageModeGestures'

import type { HistoryRelay } from '../../../../canvas/history/historyRelay'
import type { CartographerStoreHook } from '../../../../state/store'
import type { StackingMove } from '@europe-historical-atlas/core/editor/stacking'
import type { Locale } from '@europe-historical-atlas/core/i18n/locale'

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
  /** Lock or unlock the image selected (CARTO-708). */
  onToggleImageLock: () => void
  /** Move the image selected in the stacking (CARTO-708). */
  onArrangeImage: (move: StackingMove) => void
}

/** What the image commands say, and in which language. */
export interface MenuResults {
  /** Says what a command did, in the status bar's result zone. */
  onResult: (message: string) => void
  /** The page's language, read when a command runs. */
  locale: Locale
}

/**
 * What the menus' own commands do, bound to the store and the canvas's history. Entering the images' mode puts the hand
 * in hand — a press then draws nothing — and leaving it keeps the hand (CARTO-697).
 * @param store - the store
 * @param history - the canvas's undo and redo, gesture first — never `store.undo()` straight (ARCH-101)
 * @param results - where the image commands say what they did, and in which language
 * @returns the six commands
 */
export function menuGestures(
  store: CartographerStoreHook,
  history: HistoryRelay,
  results: MenuResults
): MenuGestures {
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
      switchImageMode(store, !store.getState().imageMode)
    },
    onToggleImageLock: () => {
      const state = store.getState()
      if (state.selectedImageId === null) {
        console.warn('[Cartographer] lock: no image is selected.')
        return
      }
      toggleImageLock(state, state.selectedImageId, arrangeWords(results.locale))
    },
    onArrangeImage: (move) => {
      arrangeSelectedImage(store.getState(), move, results.onResult, arrangeWords(results.locale))
    },
  }
}
