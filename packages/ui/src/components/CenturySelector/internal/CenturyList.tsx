import { useTranslation } from '../../../hooks/useTranslation'
import { CENTURY_LIST_COLUMNS } from '../centuryEntry'
import { CENTURY_SELECTOR_MESSAGES } from '../i18n'
import { centuryLines } from '../utils/centuryLines'

import { CenturyLabel } from './CenturyLabel'

import type { CenturyView } from '../centuryView'
import type { CSSProperties, KeyboardEvent, MouseEvent, Ref } from 'react'

/** What the list needs. */
export interface CenturyListProps {
  /** Its element, which takes the focus when it opens. */
  ref: Ref<HTMLUListElement>
  /** Its id, which the century's name points to. */
  id: string
  /** What the selector shows: its centuries, the first first, and the century named, its line selected. */
  view: CenturyView
  /** The line the keyboard is on, by its index. */
  active: number
  /** A key pressed in the list. */
  onKeyDown: (event: KeyboardEvent<HTMLUListElement>) => void
  /** A click in the list — the line is read from the element under it (`data-century`). */
  onClick: (event: MouseEvent<HTMLUListElement>) => void
}

/**
 * The list of the centuries (s15), opened over the century's name in {@link CENTURY_LIST_COLUMNS} columns read row by
 * row (lot B, plates 6 and 23): a listbox the keyboard moves in by
 * `aria-activedescendant`, so the focus stays on the list itself. A century with no map is `aria-disabled` and shows
 * « à venir » — still reached by the keyboard, so a screen reader hears it as « non disponible ».
 * @param props - its element, id, view, keyboard line and gestures
 * @param props.ref - its element
 * @param props.id - its id
 * @param props.view - its centuries and the century named
 * @param props.active - the keyboard's line
 * @param props.onKeyDown - a key pressed in it
 * @param props.onClick - a click in it
 * @returns the list
 */
export function CenturyList({ ref, id, view, active, onKeyDown, onClick }: CenturyListProps) {
  // Context
  const t = useTranslation(CENTURY_SELECTOR_MESSAGES)

  // Derived
  const lines = centuryLines(view.entries, t)
  const activeLine = lines[active]

  // Render
  return (
    <ul
      ref={ref}
      id={id}
      role="listbox"
      tabIndex={-1}
      aria-label={t('list')}
      aria-activedescendant={
        activeLine === undefined ? undefined : `${id}-${String(activeLine.century)}`
      }
      className="atlas-century__list"
      style={{ '--atlas-century-columns': CENTURY_LIST_COLUMNS } as CSSProperties}
      onKeyDown={onKeyDown}
      onClick={onClick}
    >
      {lines.map((line, index) => (
        <li
          key={line.century}
          id={`${id}-${String(line.century)}`}
          role="option"
          className="atlas-century__option"
          data-century={line.century}
          data-active={index === active}
          aria-label={line.label}
          aria-selected={line.century === view.century}
          aria-disabled={line.year === null}
        >
          <span className="atlas-century__option-name">
            <CenturyLabel name={line.name} />
          </span>
          <span className="atlas-century__option-short">
            <CenturyLabel name={line.shortName} />
          </span>
          <span className="atlas-century__option-year">{line.year ?? t('upcoming')}</span>
        </li>
      ))}
    </ul>
  )
}
