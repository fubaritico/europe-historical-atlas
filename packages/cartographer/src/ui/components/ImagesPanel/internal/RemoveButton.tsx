import { useTranslation } from '../../../hooks/useTranslation'
import { BarIcon } from '../../../icons/barIcons'
import { IMAGES_PANEL_MESSAGES } from '../i18n'

/**
 * The button that takes an image off the map.
 * @param props - the image's name and what the button does
 * @param props.name - the image's file name
 * @param props.onRemove - the button was pressed
 * @returns the button
 */
export function RemoveButton({ name, onRemove }: { name: string; onRemove: () => void }) {
  // Context
  const t = useTranslation(IMAGES_PANEL_MESSAGES)

  // Render
  return (
    <button
      type="button"
      className="image-row__remove"
      aria-label={t('remove', { name })}
      title={t('remove', { name })}
      onClick={onRemove}
    >
      <BarIcon name="trash" />
    </button>
  )
}
