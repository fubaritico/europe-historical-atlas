import { useTranslation } from '../../../hooks/useTranslation'
import { BarIcon } from '../../../icons/barIcons'
import { IMAGES_PANEL_MESSAGES } from '../i18n'

/**
 * An image's lock (CARTO-708, the dev's glyphs of 2026-12-13): pressed, a click on the map goes through the image — to the
 * one under it, or to nothing; pressed again, the image is taken by a click again.
 * @param props - the image's name and its lock
 * @param props.name - the image's file name
 * @param props.locked - whether the image is locked
 * @param props.off - whether the lock is out of use — on the hidden original of a merge, inert as its whole row
 * @param props.onToggle - the lock was pressed
 * @returns the button
 */
export function LockButton({
  name,
  locked,
  off,
  onToggle,
}: {
  name: string
  locked: boolean
  off: boolean
  onToggle: () => void
}) {
  // Context
  const t = useTranslation(IMAGES_PANEL_MESSAGES)

  // Handlers
  const handleClick = () => {
    if (off) {
      console.warn(`[Cartographer] lock declined: "${name}" is set aside by a merge.`)
      return
    }
    onToggle()
  }

  // Render
  return (
    <button
      type="button"
      className="image-row__lock"
      aria-label={t('lock', { name })}
      title={locked ? t('unlock', { name }) : t('lock', { name })}
      aria-pressed={locked}
      aria-disabled={off}
      onClick={handleClick}
    >
      <BarIcon name={locked ? 'locked' : 'unlocked'} />
    </button>
  )
}
