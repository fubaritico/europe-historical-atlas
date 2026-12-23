import { imageMoves } from '@europe-historical-atlas/core/editor/imageStacking'

import type { CartographerStore } from '../../../../state/store'
import type { EditorMenuState } from '../editorMenusProps'

/**
 * What Édition reads of the reference image selected (CARTO-708): its lock, and the moves that would change anything.
 * @param imageMode - whether the images are being edited
 * @param images - the images of the map
 * @param selectedId - the image selected, or `null`
 * @returns the image's state, or `null` when none is selected, it is hidden, or the mode is off
 */
export function imageMenuState(
  imageMode: boolean,
  images: CartographerStore['images'],
  selectedId: string | null
): EditorMenuState['image'] {
  const image = imageMode
    ? images.find((held) => held.id === selectedId && held.hidden !== true)
    : undefined
  return image === undefined
    ? null
    : { locked: image.locked === true, moves: imageMoves(images, image.id) }
}
