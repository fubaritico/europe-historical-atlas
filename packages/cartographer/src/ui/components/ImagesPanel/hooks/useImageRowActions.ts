import { useLocale } from '../../../hooks/useLocale'
import { useTranslation } from '../../../hooks/useTranslation'
import { arrangeWords } from '../../../utils/arrange'
import { toggleImageLock } from '../../../utils/arrangeImage'
import { IMAGES_PANEL_MESSAGES } from '../i18n'

import type { CartographerStoreHook } from '../../../../state/store'
import type { ImageListProps } from '../imageListProps'

/**
 * What a row of `{Images}` records, each a step named for its image in the language of the moment: the end of an opacity's
 * gesture, the bin, the lock (CARTO-708).
 * @param store - the store the images live in
 * @returns the three callbacks of the list
 */
export function useImageRowActions(
  store: CartographerStoreHook
): Pick<ImageListProps, 'onCommitOpacity' | 'onRemove' | 'onToggleLock'> {
  // Store
  const images = store((state) => state.images)

  // Store actions
  const removeImage = store((state) => state.removeImage)
  const commit = store((state) => state.commit)

  // Context
  const t = useTranslation(IMAGES_PANEL_MESSAGES)
  const locale = useLocale()

  // Handlers
  const nameOf = (id: string): string => images.find((image) => image.id === id)?.name ?? id

  // Return
  return {
    onCommitOpacity: (id) => {
      commit({ kind: 'image-opacity', label: t('opacityStep', { name: nameOf(id) }) })
    },
    onRemove: (id) => {
      removeImage(id, { kind: 'remove-image', label: t('removeStep', { name: nameOf(id) }) })
    },
    onToggleLock: (id) => {
      toggleImageLock(store.getState(), id, arrangeWords(locale))
    },
  }
}
