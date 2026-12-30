/**
 * The stacking of the reference images (CARTO-708, the dev, 2026-12-13: « gérer l'ordre front/back comme pour les
 * policies »): Illustrator's four Arrange commands, on the list of images, which is painted back to front.
 *
 * **Among the images shown**: the hidden original of a merge keeps its slot and is neither moved nor counted — nothing of
 * it is painted, so it is never in front of or behind anything. The shown images are permuted among the slots they already
 * hold, as the territories are among their siblings (`stacking.ts`).
 */

import { destination } from './stacking'

import type { ReferenceImage } from './referenceImage'
import type { StackingMove } from './stacking'

/**
 * The slots, in the list, of the images shown, back to front.
 * @param images - the images
 * @returns their indices
 */
function shownSlots(images: readonly ReferenceImage[]): number[] {
  return images.flatMap((image, index) => (image.hidden === true ? [] : [index]))
}

/**
 * Which moves would change anything for an image — what the menus enable.
 * @param images - the images, back to front
 * @param id - which image
 * @returns per move, whether it would move the image; all `false` for an unknown or a hidden image
 */
export function imageMoves(
  images: readonly ReferenceImage[],
  id: string
): Record<StackingMove, boolean> {
  const slots = shownSlots(images)
  const from = slots.findIndex((slot) => images[slot]?.id === id)
  const moves = (move: StackingMove): boolean =>
    from >= 0 && destination(from, slots.length, move) !== from
  return {
    front: moves('front'),
    forward: moves('forward'),
    backward: moves('backward'),
    back: moves('back'),
  }
}

/**
 * The list with one image moved in the stacking.
 * @param images - the images, back to front
 * @param id - which image
 * @param move - the command
 * @returns a new list; `null` when the image is unknown, hidden, or would not move
 */
export function withImageMoved(
  images: readonly ReferenceImage[],
  id: string,
  move: StackingMove
): readonly ReferenceImage[] | null {
  if (!imageMoves(images, id)[move]) return null
  const slots = shownSlots(images)
  const shown = slots.flatMap((slot) => {
    const image = images[slot]
    return image === undefined ? [] : [image]
  })
  const from = shown.findIndex((image) => image.id === id)
  const [moved] = shown.splice(from, 1)
  if (moved === undefined) return null
  shown.splice(destination(from, shown.length + 1, move), 0, moved)
  const next = [...images]
  slots.forEach((slot, rank) => {
    const image = shown[rank]
    if (image !== undefined) next[slot] = image
  })
  return next
}
