import { useSelectedImage } from '../../hooks/useSelectedImage'
import { useTranslation } from '../../hooks/useTranslation'
import { Panel } from '../Panel'

import { ENVELOPE_PANEL_MESSAGES } from './i18n'
import { EnvelopeSection } from './internal/EnvelopeSection'

import type { CartographerStoreHook } from '../../../state/store'

/**
 * `{Envelope}` — the envelope of the image selected: its mode, its curvature, « Fusionner la transformation » and
 * « Réinitialiser » (the dev's mockup, 2026-12-11). Apart from the stretch and the box's size, which are `{Transform}`'s.
 *
 * The shell/view/binding split (`react-canvas-and-panels`): {@link EnvelopeFields} takes the image and the callbacks,
 * this is the one place that knows there is a store.
 * @param props - the store
 * @param props.store - the store the images live in
 * @returns the panel
 */
export function EnvelopePanel({ store }: { store: CartographerStoreHook }) {
  // Store
  const selected = useSelectedImage(store)

  // Context
  const t = useTranslation(ENVELOPE_PANEL_MESSAGES)

  // Render
  return (
    <Panel title={t('title')} zone="envelope-panel">
      {selected !== undefined ? (
        <EnvelopeSection store={store} image={selected} />
      ) : (
        <p className="image-fields__empty">{t('noImage')}</p>
      )}
    </Panel>
  )
}
