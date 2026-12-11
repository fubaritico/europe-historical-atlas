import { useTranslation } from '../../../hooks/useTranslation'
import { BarIcon } from '../../../icons/barIcons'
import { IMAGES_PANEL_MESSAGES } from '../i18n'

import { OpacityField } from './OpacityField'

import type { ImageListProps } from '../imageListProps'
import type { ReferenceImage } from '@europe-historical-atlas/core/editor/referenceImage'

/**
 * One row: the image's name — which selects it while the images are edited — its opacity slider and figure, and the
 * button that takes it off.
 *
 * @param props - the image and the list's callbacks
 * @param props.image - the image
 * @param props.selectedId - the image selected
 * @param props.editing - whether the images are being edited
 * @param props.onSelect - the row was chosen
 * @param props.onPreviewOpacity - the slider moved
 * @param props.onCommitOpacity - the slider was let go
 * @param props.onRemove - the image's button was pressed
 * @returns the row
 */
export function ImageRow({
  image,
  selectedId,
  editing,
  onSelect,
  onPreviewOpacity,
  onCommitOpacity,
  onRemove,
}: Omit<ImageListProps, 'images'> & { image: ReferenceImage }) {
  // Context
  const t = useTranslation(IMAGES_PANEL_MESSAGES)

  // Derived
  const { id, name } = image

  // Handlers
  const handleSelect = () => {
    onSelect(id)
  }
  const handleRemove = () => {
    onRemove(id)
  }

  // Render
  return (
    <li className="image-row" data-selected={selectedId === id}>
      <button
        type="button"
        className="image-row__name"
        aria-pressed={selectedId === id}
        aria-label={t('select', { name })}
        title={name}
        disabled={!editing}
        onClick={handleSelect}
      >
        {name}
      </button>
      <OpacityField
        image={image}
        onPreviewOpacity={onPreviewOpacity}
        onCommitOpacity={onCommitOpacity}
      />
      <button
        type="button"
        className="image-row__remove"
        aria-label={t('remove', { name })}
        title={t('remove', { name })}
        onClick={handleRemove}
      >
        <BarIcon name="trash" />
      </button>
    </li>
  )
}
