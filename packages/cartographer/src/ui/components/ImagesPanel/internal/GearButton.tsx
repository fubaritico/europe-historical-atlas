import { useTranslation } from '../../../hooks/useTranslation'
import { BarIcon } from '../../../icons/barIcons'
import { IMAGES_PANEL_MESSAGES } from '../i18n'

/**
 * An image's gear (the dev, 2026-12-11): it opens, under the row, the image's envelope and transformation, and closes them
 * again. **Off** until something is set on the image, so that the settings are reached from the row only once they mean
 * something; an open one can always be closed. Off is `aria-disabled`, never `disabled` (`BarButton`'s rule): the keyboard
 * keeps the focus on it and reaches its reason.
 * @param props - the image's name and the gear's state
 * @param props.name - the image's file name
 * @param props.open - whether the settings are open
 * @param props.off - whether the gear is off
 * @param props.onToggle - the gear was pressed
 * @returns the button
 */
export function GearButton({
  name,
  open,
  off,
  onToggle,
}: {
  name: string
  open: boolean
  off: boolean
  onToggle: () => void
}) {
  // Context
  const t = useTranslation(IMAGES_PANEL_MESSAGES)

  // Handlers
  const handleClick = () => {
    if (off) {
      console.warn(`[Cartographer] settings of "${name}" declined: nothing is set yet.`)
      return
    }
    onToggle()
  }

  // Render
  return (
    <button
      type="button"
      className="image-row__gear"
      aria-label={t('settings', { name })}
      title={off ? t('settingsOff') : t('settings', { name })}
      aria-expanded={open}
      aria-disabled={off}
      onClick={handleClick}
    >
      <BarIcon name="gear" />
    </button>
  )
}
