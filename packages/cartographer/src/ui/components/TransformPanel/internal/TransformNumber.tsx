import { useTranslation } from '../../../hooks/useTranslation'
import { NumberField } from '../../NumberField'
import { TRANSFORM_PANEL_MESSAGES } from '../i18n'

import type { TransformActions } from '../hooks/useTransformActions'
import type { TransformPanelMessageKey } from '../i18n'
import type { TransformField } from '@europe-historical-atlas/core/editor/imageFields'
import type { ReferenceImage } from '@europe-historical-atlas/core/editor/referenceImage'

/** What one number of the Classic transformation is. */
export interface TransformNumberSpec {
  /** Which field of the image it sets. */
  field: TransformField
  /** Its word, in the panel's catalogue. */
  label: TransformPanelMessageKey
  /** Its unit's word, in the panel's catalogue. */
  unit: TransformPanelMessageKey
  /** The value in force. */
  value: number
  /** The lowest value. */
  min: number
  /** The highest value. */
  max: number
  /** How many decimals it shows at most. */
  decimals?: number
}

/**
 * One number of the Classic transformation: its label and its field, which shows each number as it is typed and records
 * the step once, when the typing settles.
 * @param props - what the number is, the image and the callbacks
 * @param props.spec - what the number is
 * @param props.image - the image selected
 * @param props.actions - the callbacks
 * @returns the label and the field
 */
export function TransformNumber({
  spec,
  image,
  actions,
}: {
  spec: TransformNumberSpec
  image: ReferenceImage
  actions: TransformActions
}) {
  // Context
  const t = useTranslation(TRANSFORM_PANEL_MESSAGES)

  // Handlers
  const handleLive = (value: number): boolean => actions.onField(image, spec.field, value)
  // A value refused is not a step: the field puts the image back as it was.
  const handleSettle = (value: number): boolean => {
    if (!actions.onField(image, spec.field, value)) return false
    const end = spec.field === 'angle' ? actions.onTurnEnd : actions.onSizeEnd
    end(image)
    return true
  }

  // Render
  return (
    <>
      <span className="image-fields__label">{t(spec.label)}</span>
      <NumberField
        value={spec.value}
        min={spec.min}
        max={spec.max}
        label={t(spec.label)}
        unit={t(spec.unit)}
        decimals={spec.decimals ?? 0}
        onLive={handleLive}
        onSettle={handleSettle}
      />
    </>
  )
}
