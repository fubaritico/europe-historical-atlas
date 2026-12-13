import {
  ANGLE_RANGE,
  MAX_SIZE,
  MIN_SIZE,
  transformValues,
} from '@europe-historical-atlas/core/editor/imageFields'

import { useTranslation } from '../../../hooks/useTranslation'
import { TRANSFORM_PANEL_MESSAGES } from '../i18n'

import { TransformNumber } from './TransformNumber'

import type { TransformActions } from '../hooks/useTransformActions'
import type { ReferenceImage } from '@europe-historical-atlas/core/editor/referenceImage'

/** What a size field accepts: core's bounds, in backdrop pixels. */
const SIZE = { unit: 'px', min: MIN_SIZE, max: MAX_SIZE } as const

/**
 * **Classic**: the box's width and height in pixels, and its rotation in degrees.
 * @param props - the image and what the fields do
 * @param props.image - the image selected
 * @param props.actions - the callbacks
 * @returns the fields
 */
export function ClassicFields({
  image,
  actions,
}: {
  image: ReferenceImage
  actions: TransformActions
}) {
  // Context
  const t = useTranslation(TRANSFORM_PANEL_MESSAGES)

  // Derived
  const { width, height, angle } = transformValues(image.corners)

  // Render
  return (
    <>
      <p className="image-fields__heading">{t('classic')}</p>
      <div className="image-fields__row">
        <TransformNumber
          spec={{ field: 'width', label: 'width', value: width, ...SIZE }}
          image={image}
          actions={actions}
        />
      </div>
      <div className="image-fields__row">
        <TransformNumber
          spec={{ field: 'height', label: 'height', value: height, ...SIZE }}
          image={image}
          actions={actions}
        />
      </div>
      <div className="image-fields__row">
        <TransformNumber
          spec={{
            field: 'angle',
            label: 'rotation',
            unit: 'degree',
            value: angle,
            ...ANGLE_RANGE,
            decimals: 1,
          }}
          image={image}
          actions={actions}
        />
      </div>
    </>
  )
}
