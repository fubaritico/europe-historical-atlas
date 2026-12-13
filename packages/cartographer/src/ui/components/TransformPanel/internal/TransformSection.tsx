import { useTransformActions } from '../hooks/useTransformActions'

import { TransformFields } from './TransformFields'

import type { CartographerStoreHook } from '../../../../state/store'
import type { ReferenceImage } from '@europe-historical-atlas/core/editor/referenceImage'

/**
 * The transformation's fields of one image, bound to the store — for a panel (`{Transform}`, the image selected) and for an
 * image's row in `{Images}` (its gear) alike.
 * @param props - the store and the image
 * @param props.store - the store the images live in
 * @param props.image - the image the fields set
 * @returns the fields
 */
export function TransformSection({
  store,
  image,
}: {
  store: CartographerStoreHook
  image: ReferenceImage
}) {
  // Handlers
  const actions = useTransformActions(store)

  // Render
  return <TransformFields image={image} actions={actions} />
}
