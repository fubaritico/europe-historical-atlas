import { useTranslation } from '../../../hooks/useTranslation'
import { IMAGES_PANEL_MESSAGES } from '../i18n'

/**
 * An image's name, which selects it while the images are edited — never the hidden original of a merge, whose name stays
 * reachable by the keyboard with what it is (`aria-disabled`, as `BarButton` does).
 * @param props - the name and the state
 * @param props.name - the image's file name
 * @param props.selected - whether the image is the one selected
 * @param props.editing - whether the images are being edited: only then is the name pressable
 * @param props.setAside - whether the image is the hidden original of a merge
 * @param props.onSelect - the name was pressed
 * @returns the button
 */
export function NameButton({
  name,
  selected,
  editing,
  setAside,
  onSelect,
}: {
  name: string
  selected: boolean
  editing: boolean
  setAside: boolean
  onSelect: () => void
}) {
  // Context
  const t = useTranslation(IMAGES_PANEL_MESSAGES)

  // Handlers
  const handleClick = () => {
    if (setAside) {
      console.warn(`[Cartographer] select declined: "${name}" is set aside by a merge.`)
      return
    }
    onSelect()
  }

  // Render
  return (
    <button
      type="button"
      className="image-row__name"
      aria-pressed={selected}
      aria-label={t('select', { name })}
      title={setAside ? t('setAside', { name }) : name}
      disabled={!editing}
      aria-disabled={setAside}
      onClick={handleClick}
    >
      {name}
    </button>
  )
}
