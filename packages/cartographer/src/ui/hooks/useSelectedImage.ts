import type { CartographerStoreHook } from '../../state/store'
import type { ReferenceImage } from '@europe-historical-atlas/core/editor/referenceImage'

/**
 * The image the panels of the images' mode set (`{Envelope}`, `{Transform}`): the one selected, while the images are
 * edited — never the hidden original of a merge.
 * @param store - the store the images live in
 * @returns the image, or `undefined` when none is to be set
 */
export function useSelectedImage(store: CartographerStoreHook): ReferenceImage | undefined {
  // Store
  const images = store((state) => state.images)
  const selectedId = store((state) => state.selectedImageId)
  const editing = store((state) => state.imageMode)

  // Return
  return editing
    ? images.find((image) => image.id === selectedId && image.hidden !== true)
    : undefined
}
