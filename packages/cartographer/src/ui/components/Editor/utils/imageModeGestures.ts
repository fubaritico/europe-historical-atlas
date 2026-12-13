import type { CartographerStoreHook } from '../../../../state/store'

/** The two switches of the document bar (CARTO-697). */
export interface ImageModeGestures {
  /** Go into the images' mode: the drawing's tool goes back to the hand first, as the menu's command does. */
  onImageMode: () => void
  /** Go back to the map's mode. */
  onMapMode: () => void
}

/**
 * Put the images' mode on or off — the one place every way in goes through (the menu's command, the document bar's two
 * buttons). Entering it puts the hand in hand first, so a press then draws nothing; leaving it keeps the hand. A mode
 * already as asked is left as it is.
 * @param store - the store the mode lives in
 * @param on - whether the images are to be edited
 */
export function switchImageMode(store: CartographerStoreHook, on: boolean): void {
  const state = store.getState()
  if (state.imageMode === on) return
  if (on) state.selectTool('navigate')
  state.setImageMode(on)
}

/**
 * What the document bar's two mode buttons do to the store. Each reads the store when it is pressed — a mode already on is
 * left as it is.
 * @param store - the store the mode lives in
 * @returns the two gestures
 */
export function imageModeGestures(store: CartographerStoreHook): ImageModeGestures {
  return {
    onImageMode: () => {
      switchImageMode(store, true)
    },
    onMapMode: () => {
      switchImageMode(store, false)
    },
  }
}
