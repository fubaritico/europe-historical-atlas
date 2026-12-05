import { useTranslation } from '../../../hooks/useTranslation'
import { CENTURY_SELECTOR_MESSAGES } from '../i18n'

import type { MouseEvent, Ref } from 'react'

/** What the century's name needs. */
export interface CenturyNameProps {
  /** Its element, which takes the focus back when the list closes. */
  ref: Ref<HTMLButtonElement>
  /** What it names and whether it answers. */
  named: {
    /** The century named, by its number — shown « XIᵉ siècle », heard « XIᵉ siècle, carte de 1100 ». */
    century: number
    /** Its map's year, shown under it. */
    year: number
    /** Whether a map is loading: the name then opens nothing (the dev, 2026-11-29) — said, not removed, so it keeps the focus. */
    busy: boolean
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
 * @param props.named - the century named, its map's year, and whether a map is loading
 * @param props.listId - the list's id while open
 * @param props.onPress - its press
 * @returns the button
 */
export function CenturyName({ ref, named, listId, onPress }: CenturyNameProps) {
  // Context
  const t = useTranslation(CENTURY_SELECTOR_MESSAGES)

  // Derived
  const { century, year, busy } = named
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
      aria-disabled={busy}
      aria-label={t('withMap', { century: name, year: String(year) })}
      onClick={onPress}
    >
      <span className="atlas-century__century">{name}</span>
      <span className="atlas-century__year">{year}</span>
    </button>
  )
}
