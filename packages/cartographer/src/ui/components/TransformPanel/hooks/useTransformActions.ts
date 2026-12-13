import { withTransformField } from '@europe-historical-atlas/core/editor/imageFields'

import { useTranslation } from '../../../hooks/useTranslation'
import { TRANSFORM_PANEL_MESSAGES } from '../i18n'

import type { CartographerStoreHook } from '../../../../state/store'
import type { TransformField } from '@europe-historical-atlas/core/editor/imageFields'
import type { ReferenceImage } from '@europe-historical-atlas/core/editor/referenceImage'

/** What the transformation's controls do to the image selected. */
export interface TransformActions {
  /** A size or the rotation changed: show it now, record nothing; `false` when it was refused. */
  onField: (image: ReferenceImage, field: TransformField, value: number) => boolean
  /** A size's gesture ended: record it. */
  onSizeEnd: (image: ReferenceImage) => void
  /** The rotation's gesture ended: record it. */
  onTurnEnd: (image: ReferenceImage) => void
  /** The stretch or its start changed: show it now, record nothing; `false` when the corners cannot carry it. */
  onStretch: (image: ReferenceImage, amount: number, start: number) => boolean
  /** The stretch's gesture ended: record it. */
  onStretchEnd: (image: ReferenceImage) => void
}

/**
 * The binding of the transformation panel to the store: previews are the store's, each gesture recorded as one step named for
 * the image, in the language of the moment.
 * @param store - the store the images live in
 * @returns the callbacks
 */
export function useTransformActions(store: CartographerStoreHook): TransformActions {
  // Store actions
  const previewImageCorners = store((state) => state.previewImageCorners)
  const previewImageStretch = store((state) => state.previewImageStretch)
  const commit = store((state) => state.commit)

  // Context
  const t = useTranslation(TRANSFORM_PANEL_MESSAGES)

  // Return
  return {
    onField: ({ id, corners }, field, value) => {
      const next = withTransformField(corners, field, value)
      if (next === null) {
        console.warn(
          `[Cartographer] the ${field} ${String(value)} is refused: the image is kept as it was.`
        )
        return false
      }
      return previewImageCorners(id, next)
    },
    onSizeEnd: ({ name }) => {
      commit({ kind: 'image-size', label: t('sizeStep', { name }) })
    },
    onTurnEnd: ({ name }) => {
      commit({ kind: 'image-rotate', label: t('turnStep', { name }) })
    },
    onStretch: ({ id }, amount, start) => previewImageStretch(id, amount, start),
    onStretchEnd: ({ name }) => {
      commit({ kind: 'image-stretch', label: t('stretchStep', { name }) })
    },
  }
}
