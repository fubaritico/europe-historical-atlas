import { imageMoves } from '@europe-historical-atlas/core/editor/imageStacking'

import { useLocale } from '../../../hooks/useLocale'
import { arrangeWords } from '../../../utils/arrange'
import { arrangeImage, toggleImageLock } from '../../../utils/arrangeImage'
import { ImageStackMenu } from '../../TerritoryStackMenu'

import type { CartographerStoreHook } from '../../../../state/store'
import type { ViewportPoint } from '../../../../viewport/viewport'
import type { StackingMove } from '@europe-historical-atlas/core/editor/stacking'

/** Which row's menu is open, and where. */
export interface ImageMenuRequest {
  /** The image it acts on. */
  id: string
  /** Where it opens, in viewport pixels. */
  at: ViewportPoint
}

/**
 * The context menu of a row of `{Images}` wired to the store (CARTO-708): the image read on every render — an undo can take
 * it away while the menu is open, and then nothing is shown — its lock and its moves recorded as steps, said in the
 * status bar's result zone.
 * @param props - the store, the request, where to say and how to close
 * @param props.store - the store the image is read from and the commands recorded in
 * @param props.request - which row's menu is open, and where
 * @param props.onResult - says what a command did
 * @param props.onClose - closes the menu
 * @returns the menu, or nothing when the image is gone
 */
export function ImageMenu({
  store,
  request,
  onResult,
  onClose,
}: {
  store: CartographerStoreHook
  request: ImageMenuRequest
  onResult: (message: string | null) => void
  onClose: () => void
}) {
  // Store
  const images = store((state) => state.images)

  // Context
  const locale = useLocale()

  // Derived
  const image = images.find((held) => held.id === request.id)

  // Handlers
  const handleChoose = (move: StackingMove) => {
    arrangeImage(store.getState(), request.id, move, onResult, arrangeWords(locale))
  }
  const handleToggleLock = () => {
    toggleImageLock(store.getState(), request.id, arrangeWords(locale))
  }

  // Render
  if (image === undefined) return null
  return (
    <ImageStackMenu
      name={image.name}
      at={request.at}
      locked={image.locked === true}
      moves={imageMoves(images, image.id)}
      onChoose={handleChoose}
      onToggleLock={handleToggleLock}
      onClose={onClose}
    />
  )
}
