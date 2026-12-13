import { Button } from '@fubaritico/react/Button'

import { rowStretchOf } from '@europe-historical-atlas/core/editor/imageWarp'

import { useTranslation } from '../../../hooks/useTranslation'
import { ENVELOPE_PANEL_MESSAGES } from '../i18n'

import type { EnvelopeActions } from '../hooks/useEnvelopeActions'
import type { ReferenceImage } from '@europe-historical-atlas/core/editor/referenceImage'

/**
 * The two buttons under the curvature: « Fusionner la transformation », greyed while there is nothing to merge — no
 * envelope and no progressive stretch, what the bake lays flat — and « Réinitialiser », greyed while there is nothing to
 * reset.
 * @param props - the image and what the buttons do
 * @param props.image - the image selected
 * @param props.actions - the callbacks
 * @returns the buttons
 */
export function EnvelopeButtons({
  image,
  actions,
}: {
  image: ReferenceImage
  actions: EnvelopeActions
}) {
  // Context
  const t = useTranslation(ENVELOPE_PANEL_MESSAGES)

  // Handlers
  const handleMerge = () => {
    actions.onMerge(image)
  }
  const handleReset = () => {
    actions.onReset(image)
  }

  // Render
  return (
    <div className="image-fields__buttons">
      <Button
        type="button"
        variant="secondary"
        title={t('mergeHint')}
        disabled={image.warp === undefined && rowStretchOf(image) === undefined}
        onClick={handleMerge}
      >
        {t('merge')}
      </Button>
      <Button
        type="button"
        variant="secondary"
        title={t('resetHint')}
        disabled={image.warp === undefined && image.mergedFrom === undefined}
        onClick={handleReset}
      >
        {t('reset')}
      </Button>
    </div>
  )
}
