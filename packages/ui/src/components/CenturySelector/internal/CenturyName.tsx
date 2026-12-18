import { useTranslation } from '../../../hooks/useTranslation'
import { CENTURY_SELECTOR_MESSAGES } from '../i18n'

import { CenturyLabel } from './CenturyLabel'

import type { MouseEvent, Ref } from 'react'

/** What the century's name needs. */
export interface CenturyNameProps {
  /** Its element, which takes the focus back when the list closes. */
  ref: Ref<HTMLButtonElement>
  /** What it names. */
  named: {
    /** The century named, by its number — shown « XIᵉ siècle », heard « XIᵉ siècle, carte de 1100 ». */
    century: number
    /** Its map's year, shown under it. */
    year: number
  }
  /** The list's id while it is open, `undefined` while it is closed — so `aria-expanded` says which. */
  listId: string | undefined
  /** Its press: open or close the list. The click says whether it came from the keyboard. */
  onPress: (event: MouseEvent<HTMLButtonElement>) => void
}

/**
 * The century's name, its map's year under it — the button that opens the list of the centuries (s15).
 * @param props - its element, century, year, list and press
 * @param props.ref - its element
 * @param props.named - the century named and its map's year
 * @param props.listId - the list's id while open
 * @param props.onPress - its press
 * @returns the button
 */
export function CenturyName({ ref, named, listId, onPress }: CenturyNameProps) {
  // Context
  const t = useTranslation(CENTURY_SELECTOR_MESSAGES)

  // Derived
  const { century, year } = named
  const name = t('century', { century })

  // Render
  return (
    <button
      ref={ref}
      type="button"
      className="atlas-century__name"
      aria-haspopup="listbox"
      aria-expanded={listId !== undefined}
      aria-controls={listId}
      aria-label={t('withMap', { century: name, year: String(year) })}
      onClick={onPress}
    >
      <span className="atlas-century__century">
        <CenturyLabel name={name} />
      </span>
      <span className="atlas-century__year">{year}</span>
    </button>
  )
}
