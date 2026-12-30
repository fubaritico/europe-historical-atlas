import { useTranslation } from '../../../hooks/useTranslation'
import { MAP_CHECK_MESSAGES } from '../i18n'

/**
 * « Aligner » on a row to confirm — the author's confirmation that the Wikidata item ties the right record.
 * Named after its territory for a screen reader, the visible word first (WCAG 2.5.3).
 * @param props - the territory and the alignment
 * @param props.id - the territory's id
 * @param props.name - the territory's name on the map
 * @param props.onAlign - aligns a territory
 * @returns the button
 */
export function AlignButton({
  id,
  name,
  onAlign,
}: {
  id: string
  name: string
  onAlign: (id: string) => void
}) {
  // Context
  const t = useTranslation(MAP_CHECK_MESSAGES)

  // Handlers
  const handleAlign = (): void => {
    onAlign(id)
  }

  // Render
  return (
    <button
      type="button"
      className="ui-button"
      aria-label={t('alignTerritory', { name })}
      onClick={handleAlign}
    >
      {t('align')}
    </button>
  )
}
