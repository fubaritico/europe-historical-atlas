import { useEnvelopeActions } from '../hooks/useEnvelopeActions'

import { EnvelopeFields } from './EnvelopeFields'

import type { CartographerStoreHook } from '../../../../state/store'
import type { ReferenceImage } from '@europe-historical-atlas/core/editor/referenceImage'

/**
 * The envelope's fields of one image, bound to the store — for a panel (`{Envelope}`, the image selected) and for an image's
 * row in `{Images}` (its gear) alike.
 * @param props - the store and the image
 * @param props.store - the store the images live in
 * @param props.image - the image the fields set
 * @returns the fields
 */
export function EnvelopeSection({
  store,
  image,
}: {
  store: CartographerStoreHook
  image: ReferenceImage
}) {
  // Handlers
  const actions = useEnvelopeActions(store)

  // Render
  return <EnvelopeFields image={image} actions={actions} />
}
