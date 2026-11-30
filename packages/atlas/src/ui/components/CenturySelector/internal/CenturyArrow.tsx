import { useTranslation } from '../../../hooks/useTranslation'
import { CENTURY_SELECTOR_MESSAGES } from '../i18n'

/** What an arrow needs. */
export interface CenturyArrowProps {
  /** Which side it goes to — its name, « Siècle précédent » or « Siècle suivant », and `data-direction`. */
  direction: 'previous' | 'next'
  /** `false` when no century on its side has a map, or a map is loading: greyed, its press refused. */
  available: boolean
  /** Its press, refused by the caller when it is not available. */
  onPress: () => void
}

/**
 * One of the selector's two arrows. Refused rather than disabled (`aria-disabled`): a disabled button drops the focus
 * the keyboard put on it, and the last century reached by « › » would send the focus back to the page (the year
 * switch's choice, review A11Y-001 of ATLAS-333).
 * @param props - its side, state and press
 * @param props.direction - its side
 * @param props.available - whether it goes anywhere now
 * @param props.onPress - its press
 * @returns the arrow
 */
export function CenturyArrow({ direction, available, onPress }: CenturyArrowProps) {
  // Context
  const t = useTranslation(CENTURY_SELECTOR_MESSAGES)

  // Render
  return (
    <button
      type="button"
      className="atlas-century__arrow"
      data-direction={direction}
      aria-label={t(direction)}
      aria-disabled={!available}
      onClick={onPress}
    >
      <span aria-hidden="true">{direction === 'previous' ? '‹' : '›'}</span>
    </button>
  )
}
