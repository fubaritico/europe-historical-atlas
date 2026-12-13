import { useImageBake } from '../../../hooks/useImageBake'
import { useTranslation } from '../../../hooks/useTranslation'
import { ENVELOPE_PANEL_MESSAGES } from '../i18n'
import { warpOfMode, withCurvature } from '../utils/envelope'

import type { CartographerStoreHook } from '../../../../state/store'
import type { EnvelopeMode } from '../utils/envelope'
import type { ImageWarp } from '@europe-historical-atlas/core/editor/imageWarp'
import type { ReferenceImage } from '@europe-historical-atlas/core/editor/referenceImage'

/** What the envelope's controls do to the image selected. */
export interface EnvelopeActions {
  /** A mode was chosen: lay its neutral envelope and record it at once. */
  onMode: (image: ReferenceImage, mode: EnvelopeMode) => void
  /** The curvature moved: show it now, record nothing; `false` when the corners cannot carry it. */
  onCurve: (image: ReferenceImage, warp: ImageWarp, curvature: number) => boolean
  /** The curvature's gesture ended: record it. */
  onCurveEnd: (image: ReferenceImage) => void
  /** « Fusionner la transformation »: bake the bent picture into a flat image. */
  onMerge: (image: ReferenceImage) => void
  /** « Réinitialiser »: back to the image before its envelope. */
  onReset: (image: ReferenceImage) => void
}

/**
 * The binding of the envelope panel to the store: previews are the store's, each gesture recorded as one step named for the
 * image, in the language of the moment.
 * @param store - the store the images live in
 * @returns the callbacks
 */
export function useEnvelopeActions(store: CartographerStoreHook): EnvelopeActions {
  // Store actions
  const previewImageWarp = store((state) => state.previewImageWarp)
  const resetEnvelope = store((state) => state.resetEnvelope)
  const selectImage = store((state) => state.selectImage)
  const commit = store((state) => state.commit)

  // Context
  const t = useTranslation(ENVELOPE_PANEL_MESSAGES)
  const bake = useImageBake()

  // Return
  return {
    onMode: ({ id, name }, mode) => {
      if (!previewImageWarp(id, warpOfMode(mode))) return
      commit({ kind: 'image-warp-style', label: t('modeStep', { name }) })
    },
    onCurve: ({ id }, warp, curvature) => previewImageWarp(id, withCurvature(warp, curvature)),
    onCurveEnd: ({ name }) => {
      commit({ kind: 'image-warp', label: t('curveStep', { name }) })
    },
    onMerge: ({ id }) => {
      bake(id)
    },
    onReset: ({ id, name }) => {
      const next = resetEnvelope(id, { kind: 'reset-envelope', label: t('resetStep', { name }) })
      if (next !== null) selectImage(next)
    },
  }
}
