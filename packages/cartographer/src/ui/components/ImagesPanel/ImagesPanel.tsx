import { useTranslation } from '../../hooks/useTranslation'
import { Panel } from '../Panel'

import { useWarpActions } from './hooks/useWarpActions'
import { IMAGES_PANEL_MESSAGES } from './i18n'
import { ImageList } from './internal/ImageList'
import { WarpFields } from './internal/WarpFields'

import type { CartographerStoreHook } from '../../../state/store'

/**
 * `{Images}` — the reference images laid over the map (CARTO-697): each with its name, an opacity slider and a button
 * to take it off; the name selects it while the images are edited. The one panel that stays alive in that mode. Below the
 * list, the image selected shows its envelope (EHA-699): none, an arc or a cone, with the sliders of the style.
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

  // Derived
  const selected = images.find((image) => image.id === selectedId)

  // Handlers
  const warp = useWarpActions(store)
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
      />
      {editing && selected !== undefined && <WarpFields image={selected} actions={warp} />}
    </Panel>
  )
}
