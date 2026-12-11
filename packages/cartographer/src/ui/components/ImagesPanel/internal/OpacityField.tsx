import { Slider } from '@fubaritico/react/Slider'
import { Fragment } from 'react'

import { useTranslation } from '../../../hooks/useTranslation'
import { useSliderGesture } from '../hooks/useSliderGesture'
import { IMAGES_PANEL_MESSAGES } from '../i18n'

import type { ImageListProps } from '../imageListProps'
import type { ReferenceImage } from '@europe-historical-atlas/core/editor/referenceImage'

/**
 * An image's opacity: the slider and its figure. **It shows at once and records once** (`useSliderGesture`).
 * @param props - the image and the two callbacks
 * @param props.image - the image
 * @param props.onPreviewOpacity - the slider moved
 * @param props.onCommitOpacity - the slider was let go
 * @returns the slider and the figure, two cells of the row
 */
export function OpacityField({
  image,
  onPreviewOpacity,
  onCommitOpacity,
}: Pick<ImageListProps, 'onPreviewOpacity' | 'onCommitOpacity'> & { image: ReferenceImage }) {
  // Context
  const t = useTranslation(IMAGES_PANEL_MESSAGES)

  // Handlers
  const handlePreview = (opacity: number) => {
    onPreviewOpacity(image.id, opacity)
  }
  const handleCommit = () => {
    onCommitOpacity(image.id)
  }
  const gesture = useSliderGesture(handlePreview, handleCommit)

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
      />
      <span className="layer-row__figure">{image.opacity}%</span>
    </Fragment>
  )
}
