import { imageMoves } from '@europe-historical-atlas/core/editor/imageStacking'

import { arrangeSelected } from './arrange'

import type { ArrangeWords } from './arrange'
import type { CartographerStore } from '../../state/store'
import type { StackingMove } from '@europe-historical-atlas/core/editor/stacking'

/**
 * The reference images' stacking and lock (CARTO-708), one way for every place they are asked from — a row's context
 * menu, the *Édition* menu, the stacking keys in the images' mode — as `arrange.ts` is for the territories: the step named
 * as theirs is, *"bring to front — plate.png"*, and what was done said in the result zone.
 */

/** What the image commands read and call of the store. */
export type ImageCommandState = Pick<
  CartographerStore,
  'images' | 'restackImage' | 'setImageLocked'
>

/**
 * Move an image in the stacking as one step, and say it.
 * @param state - the store's state
 * @param id - the image
 * @param move - the command
 * @param onResult - where to say what was done
 * @param words - the command's words, in the page's language
 * @returns `true` when it moved
 */
export function arrangeImage(
  state: ImageCommandState,
  id: string,
  move: StackingMove,
  onResult: (message: string) => void,
  words: ArrangeWords
): boolean {
  const image = state.images.find((held) => held.id === id)
  const label = words.actions(move)
  if (image === undefined) {
    console.warn(`[Cartographer] the move "${move}": no image ${id}.`)
    return false
  }
  if (!imageMoves(state.images, id)[move]) {
    console.warn(`[Cartographer] the move "${move}" of ${image.name}: already in place.`)
    onResult(words.arrange('alreadyInPlace', { move: label, name: image.name }))
    return false
  }
  const step = words.arrange('moved', {
    move: label.toLocaleLowerCase(words.locale),
    name: image.name,
  })
  if (!state.restackImage(id, move, { kind: 'restack-image', label: step })) return false
  onResult(words.arrange('moved', { move: label, name: image.name }))
  return true
}

/**
 * Move the image selected — the stacking keys and the *Édition* menu in the images' mode. Nothing selected: said, and
 * nothing recorded.
 * @param state - the store's state, read when the command runs
 * @param move - the command
 * @param onResult - where to say what was done, or why nothing was
 * @param words - the command's words, in the page's language
 */
export function arrangeSelectedImage(
  state: ImageCommandState & Pick<CartographerStore, 'selectedImageId'>,
  move: StackingMove,
  onResult: (message: string) => void,
  words: ArrangeWords
): void {
  if (state.selectedImageId === null) {
    console.warn(`[Cartographer] the move "${move}": no image is selected.`)
    onResult(
      words.arrange('needsImage', { move: words.actions(move).toLocaleLowerCase(words.locale) })
    )
    return
  }
  arrangeImage(state, state.selectedImageId, move, onResult, words)
}

/**
 * Lock an image, or unlock it, as one step.
 * @param state - the store's state
 * @param id - the image
 * @param words - the command's words, in the page's language
 * @returns `true` when it changed
 */
export function toggleImageLock(
  state: ImageCommandState,
  id: string,
  words: ArrangeWords
): boolean {
  const image = state.images.find((held) => held.id === id)
  if (image === undefined) {
    console.warn(`[Cartographer] lock: no image ${id}.`)
    return false
  }
  const locking = image.locked !== true
  const label = words.arrange(locking ? 'imageLocked' : 'imageUnlocked', { name: image.name })
  return state.setImageLocked(id, locking, { kind: 'lock-image', label })
}

/**
 * The stacking keys' command: the image selected while the images are edited, the territory selected otherwise — the
 * drawing is out of sight in the images' mode, so a key never moves it there.
 * @param state - the store's state, read when the key is pressed
 * @param move - the command
 * @param onResult - where to say what was done, or why nothing was
 * @param words - the command's words, in the page's language
 */
export function arrangeSelectedOfMode(
  state: ImageCommandState &
    Pick<
      CartographerStore,
      'selectedImageId' | 'imageMode' | 'document' | 'target' | 'restackTerritory'
    >,
  move: StackingMove,
  onResult: (message: string) => void,
  words: ArrangeWords
): void {
  if (state.imageMode) arrangeSelectedImage(state, move, onResult, words)
  else arrangeSelected(state, move, onResult, words)
}
