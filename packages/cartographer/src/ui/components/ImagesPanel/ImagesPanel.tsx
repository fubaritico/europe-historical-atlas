import { useState } from 'react'

import { useTranslation } from '../../hooks/useTranslation'
import { EnvelopeSection } from '../EnvelopePanel'
import { Panel } from '../Panel'
import { TransformSection } from '../TransformPanel'

import { IMAGES_PANEL_MESSAGES } from './i18n'
import { ImageList } from './internal/ImageList'

import type { CartographerStoreHook } from '../../../state/store'
import type { ReferenceImage } from '@europe-historical-atlas/core/editor/referenceImage'

/**
 * `{Images}` — the reference images laid over the map (CARTO-697): each with its name, an opacity slider and a button
 * to take it off; the name selects it while the images are edited. A gear opens, under the row, the image's envelope and
 * transformation — the panels `{Envelope}` and `{Transform}` show for the image selected, by a second way in. The hidden
 * original of a merge keeps its row, greyed and inert. With those two, the panels that stay alive in that mode.
 *
 * The shell/view/binding split (`react-canvas-and-panels`): {@link ImageList} takes the images and the callbacks,
 * {@link ImagesPanel} is the one place that knows there is a store, and words the steps of the history.
 * @param props - the store
 * @param props.store - the store the images live in
 * @returns the panel
 */
export function ImagesPanel({ store }: { store: CartographerStoreHook }) {
  // Store
  const images = store((state) => state.images)
  const selectedId = store((state) => state.selectedImageId)
  const editing = store((state) => state.imageMode)

  // Store actions
  const selectImage = store((state) => state.selectImage)
  const previewImageOpacity = store((state) => state.previewImageOpacity)
  const removeImage = store((state) => state.removeImage)
  const commit = store((state) => state.commit)

  // Context
  const t = useTranslation(IMAGES_PANEL_MESSAGES)

  // State
  // The images whose settings are open under their row: a second way in to the panels of the image selected.
  const [openIds, setOpenIds] = useState<ReadonlySet<string>>(new Set())

  // Handlers
  const handleToggleSettings = (id: string) => {
    setOpenIds((held) => {
      const next = new Set(held)
      if (!next.delete(id)) next.add(id)
      return next
    })
  }
  const renderSettings = (image: ReferenceImage) => (
    <>
      <EnvelopeSection store={store} image={image} />
      <TransformSection store={store} image={image} />
    </>
  )
  const nameOf = (id: string): string => images.find((image) => image.id === id)?.name ?? id
  const handleCommitOpacity = (id: string) => {
    commit({ kind: 'image-opacity', label: t('opacityStep', { name: nameOf(id) }) })
  }
  const handleRemove = (id: string) => {
    removeImage(id, { kind: 'remove-image', label: t('removeStep', { name: nameOf(id) }) })
  }

  // Render
  return (
    <Panel title={t('title')} zone="images-panel">
      <ImageList
        images={images}
        selectedId={selectedId}
        editing={editing}
        onSelect={selectImage}
        onPreviewOpacity={previewImageOpacity}
        onCommitOpacity={handleCommitOpacity}
        onRemove={handleRemove}
        openIds={openIds}
        onToggleSettings={handleToggleSettings}
        renderSettings={renderSettings}
      />
    </Panel>
  )
}
