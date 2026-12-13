import { PERCENT_RANGE, START_RANGE } from '@europe-historical-atlas/core/editor/imageWarp'

import { useTranslation } from '../../../hooks/useTranslation'
import { SliderField } from '../../SliderField'
import { TRANSFORM_PANEL_MESSAGES } from '../i18n'

import type { TransformActions } from '../hooks/useTransformActions'
import type { ReferenceImage } from '@europe-historical-atlas/core/editor/referenceImage'

/**
 * **Progressive stretch**: how much, and where it starts from the bottom.
 * @param props - the image and what the sliders do
 * @param props.image - the image selected
 * @param props.actions - the callbacks
 * @returns the sliders
 */
export function StretchFields({
  image,
  actions,
}: {
  image: ReferenceImage
  actions: TransformActions
}) {
  // Context
  const t = useTranslation(TRANSFORM_PANEL_MESSAGES)

  // Derived
  const amount = image.stretch ?? 0
  const start = image.stretchStart ?? 0

  // Handlers
  const handleAmount = (value: number): boolean => actions.onStretch(image, value, start)
  const handleStart = (value: number): boolean => actions.onStretch(image, amount, value)
  const handleEnd = () => {
    actions.onStretchEnd(image)
  }

  // Render
  return (
    <>
      <p className="image-fields__heading image-fields__heading--rule">{t('progressive')}</p>
      <SliderField
        label={t('stretch')}
        value={amount}
        {...PERCENT_RANGE}
        unit="%"
        onLive={handleAmount}
        onSettle={handleEnd}
      />
      <SliderField
        label={t('start')}
        value={start}
        {...START_RANGE}
        unit="%"
        onLive={handleStart}
        onSettle={handleEnd}
      />
    </>
  )
}
