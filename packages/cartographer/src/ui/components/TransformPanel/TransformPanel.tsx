import { useSelectedImage } from '../../hooks/useSelectedImage'
import { useTranslation } from '../../hooks/useTranslation'
import { Panel } from '../Panel'

import { TRANSFORM_PANEL_MESSAGES } from './i18n'
import { TransformSection } from './internal/TransformSection'

import type { CartographerStoreHook } from '../../../state/store'

/**
 * `{Transform}` — the transformation of the image selected: its width, its height, its rotation, and its progressive stretch
 * (the dev's mockup, 2026-12-11). Apart from the envelope, which is `{Envelope}`'s.
 *
 * The shell/view/binding split (`react-canvas-and-panels`): {@link TransformFields} takes the image and the callbacks, this is
 * the one place that knows there is a store.
 * @param props - the store
 * @param props.store - the store the images live in
 * @returns the panel
 */
export function TransformPanel({ store }: { store: CartographerStoreHook }) {
  // Store
  const selected = useSelectedImage(store)

  // Context
  const t = useTranslation(TRANSFORM_PANEL_MESSAGES)

  // Render
  return (
    <Panel title={t('title')} zone="transform-panel">
      {selected !== undefined ? (
        <TransformSection store={store} image={selected} />
      ) : (
        <p className="image-fields__empty">{t('noImage')}</p>
      )}
    </Panel>
  )
}
