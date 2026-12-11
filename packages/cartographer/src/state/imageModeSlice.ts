import type { StateCreator } from 'zustand'

/**
 * The mode of the reference images (CARTO-697): *Édition › Éditer les images chargées* hides the drawing so the plates
 * can be selected and adjusted; *Éditer la carte* brings it back. And which image is selected in that mode.
 *
 * **Out of the undo line, like the view and the layers**: switching mode or selecting changes what the author sees and
 * handles, never the year nor the images.
 */

/** The mode's state. */
export interface ImageModeState {
  /** Whether the images are being edited — the drawing hidden, its panels and tools set aside. */
  imageMode: boolean
  /** The image selected, by id, or `null`. Only meaningful in the mode; an id the line no longer holds selects nothing. */
  selectedImageId: string | null
}

/** What may be done to the mode. */
export interface ImageModeActions {
  /**
   * Enter or leave the mode. Leaving it drops the selection: nothing is selected on the map.
   * @param on - whether the images are edited
   */
  setImageMode: (on: boolean) => void
  /**
   * Select an image, or none. Refused and said outside the mode — a plate is selectable only while the images are
   * edited (the ticket).
   * @param id - the image's id, or `null` to select none
   */
  selectImage: (id: string | null) => void
}

/** The slice. */
export type ImageModeSlice = ImageModeState & ImageModeActions

/**
 * Open the mode's slice: the map being edited, nothing selected.
 * @param set - the store's setter
 * @param get - the store's getter
 * @returns the slice
 */
export const createImageModeSlice: StateCreator<
  ImageModeSlice,
  [['zustand/subscribeWithSelector', never]],
  [],
  ImageModeSlice
> = (set, get) => ({
  imageMode: false,
  selectedImageId: null,
  setImageMode: (on): void => {
    set({ imageMode: on, selectedImageId: null })
  },
  selectImage: (id): void => {
    if (!get().imageMode && id !== null) {
      console.warn('[Cartographer] select image refused: the images are not being edited.')
      return
    }
    set({ selectedImageId: id })
  },
})
