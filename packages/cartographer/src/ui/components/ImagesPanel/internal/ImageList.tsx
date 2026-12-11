import { useTranslation } from '../../../hooks/useTranslation'
import { IMAGES_PANEL_MESSAGES } from '../i18n'

import { ImageRow } from './ImageRow'

import type { ImageListProps } from '../imageListProps'

/**
 * The images, the one laid over the others at the top — as a layers' panel lists, front first.
 * @param props - the images and the callbacks
 * @param props.images - the images, back to front
 * @returns the list, or a line saying there is none
 */
export function ImageList({ images, ...row }: ImageListProps) {
  // Context
  const t = useTranslation(IMAGES_PANEL_MESSAGES)

  // Render
  if (images.length === 0) return <p className="image-list__empty">{t('empty')}</p>
  return (
    <ul className="layer-list" aria-label={t('title')}>
      {[...images].reverse().map((image) => (
        <ImageRow key={image.id} image={image} {...row} />
      ))}
    </ul>
  )
}
