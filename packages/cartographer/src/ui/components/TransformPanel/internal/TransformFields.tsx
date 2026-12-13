import { ClassicFields } from './ClassicFields'
import { StretchFields } from './StretchFields'

import type { TransformActions } from '../hooks/useTransformActions'
import type { ReferenceImage } from '@europe-historical-atlas/core/editor/referenceImage'

/**
 * The transformation of the image selected, as the dev's mockup draws it (2026-12-11): **Classic** — its width and height in
 * pixels and its rotation in degrees, fields that work as Illustrator's do — and the **progressive stretch**, its amount and
 * where it starts from the bottom.
 * @param props - the image and what the controls do
 * @param props.image - the image selected
 * @param props.actions - the callbacks
 * @returns the fields
 */
export function TransformFields({
  image,
  actions,
}: {
  image: ReferenceImage
  actions: TransformActions
}) {
  // Render
  return (
    <div className="image-fields">
      <ClassicFields image={image} actions={actions} />
      <StretchFields image={image} actions={actions} />
    </div>
  )
}
