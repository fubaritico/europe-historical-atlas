import { useState } from 'react'

import { useTranslation } from '../../hooks/useTranslation'
import { EnvelopeSection } from '../EnvelopePanel'
import { Panel } from '../Panel'
import { TransformSection } from '../TransformPanel'

import { useImageRowActions } from './hooks/useImageRowActions'
import { useOpenIds } from './hooks/useOpenIds'
import { IMAGES_PANEL_MESSAGES } from './i18n'
import { ImageList } from './internal/ImageList'
import { ImageMenu } from './internal/ImageMenu'

import type { ImageMenuRequest } from './internal/ImageMenu'
import type { CartographerStoreHook } from '../../../state/store'
import type { ViewportPoint } from '../../../viewport/viewport'
import type { ReferenceImage } from '@europe-historical-atlas/core/editor/referenceImage'

/**
 * `{Images}` — the reference images laid over the map (CARTO-697): each with its name, an opacity slider and a button
 * to take it off; the name selects it while the images are edited. A gear opens, under the row, the image's envelope and
 * transformation — the panels `{Envelope}` and `{Transform}` show for the image selected, by a second way in. The hidden
 * original of a merge keeps its row, greyed and inert. With those two, the panels that stay alive in that mode.
 *
 * The shell/view/binding split (`react-canvas-and-panels`): {@link ImageList} takes the images and the callbacks,
 * {@link ImagesPanel} is the one place that knows there is a store, and words the steps of the history.
 * A right-click on a row opens its menu — the lock and the four stacking commands (CARTO-708) — whose results are said in
 * the status bar's result zone, as the territories' are.
 * @param props - the store and where to say what was done
 * @param props.store - the store the images live in
 * @param props.onResult - says what a command did, in the status bar's result zone
 * @returns the panel
 */
export function ImagesPanel({
  store,
  onResult,
}: {
  store: CartographerStoreHook
  onResult: (message: string | null) => void
}) {
  // Store
  const images = store((state) => state.images)
  const selectedId = store((state) => state.selectedImageId)
  const editing = store((state) => state.imageMode)

  // Store actions
  const selectImage = store((state) => state.selectImage)
  const previewImageOpacity = store((state) => state.previewImageOpacity)

  // Context
  const t = useTranslation(IMAGES_PANEL_MESSAGES)

  // State
  // The images whose settings are open under their row: a second way in to the panels of the image selected.
  const { openIds, onToggle } = useOpenIds()
  // The row whose menu is open, and where.
  const [menu, setMenu] = useState<ImageMenuRequest | null>(null)

  // Handlers
  const rowActions = useImageRowActions(store)
  const renderSettings = (image: ReferenceImage) => (
    <>
      <EnvelopeSection store={store} image={image} />
      <TransformSection store={store} image={image} />
    </>
  )
  const handleOpenMenu = (id: string, at: ViewportPoint) => {
    // The hidden original of a merge is inert: no menu, said (the review of 2026-12-13).
    if (images.find((image) => image.id === id)?.hidden === true)
      console.warn(`[Cartographer] menu declined: the image ${id} is set aside by a merge.`)
    else setMenu({ id, at })
  }
  const handleCloseMenu = () => {
    setMenu(null)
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
        {...rowActions}
        onOpenMenu={handleOpenMenu}
        openIds={openIds}
        onToggleSettings={onToggle}
        renderSettings={renderSettings}
      />
      {menu !== null && (
        <ImageMenu store={store} request={menu} onResult={onResult} onClose={handleCloseMenu} />
      )}
    </Panel>
  )
}
