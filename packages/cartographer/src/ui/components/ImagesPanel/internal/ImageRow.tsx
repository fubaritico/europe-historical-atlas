import { isImageAdjusted } from '@europe-historical-atlas/core/editor/imageFields'

import { GearButton } from './GearButton'
import { ImageSettings } from './ImageSettings'
import { NameButton } from './NameButton'
import { OpacityField } from './OpacityField'
import { RemoveButton } from './RemoveButton'

import type { ImageListProps } from '../imageListProps'
import type { ReferenceImage } from '@europe-historical-atlas/core/editor/referenceImage'

/**
 * One row: the image's name — which selects it while the images are edited — its opacity slider and figure, and the
 * gear — which opens its envelope and transformation under the row — and the button that takes it off.
 *
 * The gear stays off until something is set, and only while the images are edited. **The hidden original of a merge is
 * inert** (the review of 2026-12-13): its row stays, greyed, so the author sees what « Réinitialiser » would bring back, but
 * its name selects nothing, its opacity and gear are off and its settings close — only its bin acts, and takes the merge
 * apart.
 *
 * @param props - the image and the list's callbacks
 * @param props.image - the image
 * @param props.selectedId - the image selected
 * @param props.editing - whether the images are being edited
 * @param props.onSelect - the row was chosen
 * @param props.onPreviewOpacity - the slider moved
 * @param props.onCommitOpacity - the slider was let go
 * @param props.onRemove - the image's button was pressed
 * @param props.openIds - the images whose settings are open
 * @param props.onToggleSettings - the image's gear was pressed
 * @param props.renderSettings - the image's settings, shown under its row when open
 * @returns the row, and its settings when they are open
 */
export function ImageRow({
  image,
  selectedId,
  editing,
  onSelect,
  onPreviewOpacity,
  onCommitOpacity,
  onRemove,
  openIds,
  onToggleSettings,
  renderSettings,
}: Omit<ImageListProps, 'images'> & { image: ReferenceImage }) {
  // Derived
  const { id, name } = image
  const setAside = image.hidden === true
  const open = openIds.has(id) && editing && !setAside
  const gearOff = !open && (!editing || setAside || !isImageAdjusted(image))

  // Handlers
  const handleSelect = () => {
    onSelect(id)
  }
  const handleGear = () => {
    onToggleSettings(id)
  }
  const handleRemove = () => {
    onRemove(id)
  }

  // Render
  return (
    <>
      <li className="image-row" data-selected={selectedId === id} data-set-aside={setAside}>
        <NameButton
          name={name}
          selected={selectedId === id}
          editing={editing}
          setAside={setAside}
          onSelect={handleSelect}
        />
        <OpacityField
          image={image}
          onPreviewOpacity={onPreviewOpacity}
          onCommitOpacity={onCommitOpacity}
          disabled={setAside}
        />
        <GearButton name={name} open={open} off={gearOff} onToggle={handleGear} />
        <RemoveButton name={name} onRemove={handleRemove} />
      </li>
      {open && <ImageSettings name={name}>{renderSettings(image)}</ImageSettings>}
    </>
  )
}
