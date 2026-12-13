import { Slider } from '@fubaritico/react/Slider'
import { Fragment } from 'react'

import { useSliderGesture } from '../../../hooks/useSliderGesture'
import { useTranslation } from '../../../hooks/useTranslation'
import { NumberField } from '../../NumberField'
import { IMAGES_PANEL_MESSAGES } from '../i18n'

import type { ImageListProps } from '../imageListProps'
import type { ReferenceImage } from '@europe-historical-atlas/core/editor/referenceImage'

/**
 * An image's opacity: the slider and its figure. **It shows at once and records once** (`useSliderGesture`).
 * @param props - the image and the two callbacks
 * @param props.image - the image
 * @param props.onPreviewOpacity - the slider moved
 * @param props.onCommitOpacity - the slider was let go
 * @param props.disabled - whether the image is set aside, and its opacity out of use
 * @returns the slider and the figure, two cells of the row
 */
export function OpacityField({
  image,
  onPreviewOpacity,
  onCommitOpacity,
  disabled,
}: Pick<ImageListProps, 'onPreviewOpacity' | 'onCommitOpacity'> & {
  image: ReferenceImage
  disabled: boolean
}) {
  // Context
  const t = useTranslation(IMAGES_PANEL_MESSAGES)

  // Handlers
  const handlePreview = (opacity: number): boolean => onPreviewOpacity(image.id, opacity)
  const handleCommit = () => {
    onCommitOpacity(image.id)
  }
  const gesture = useSliderGesture(handlePreview, handleCommit)
  // A number typed is one gesture: shown, then recorded — unless it was refused, which the field undoes.
  const handleTyped = (typed: number): boolean => {
    if (!handlePreview(typed)) return false
    handleCommit()
    return true
  }

  // Render
  return (
    <Fragment>
      <Slider
        className="layer-row__opacity"
        aria-label={t('opacity', { name: image.name })}
        min={0}
        max={100}
        value={image.opacity}
        onChange={gesture.onMove}
        onChangeComplete={gesture.onEnd}
        size="sm"
        disabled={disabled}
      />
      <NumberField
        value={image.opacity}
        min={0}
        max={100}
        label={t('opacity', { name: image.name })}
        onLive={handlePreview}
        onSettle={handleTyped}
        disabled={disabled}
      />
    </Fragment>
  )
}
