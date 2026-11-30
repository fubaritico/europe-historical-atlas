import { useRef } from 'react'

import { useTranslation } from '../../hooks/useTranslation'

import { useCenturyList } from './hooks/useCenturyList'
import { useCenturyView } from './hooks/useCenturyView'
import { CENTURY_SELECTOR_MESSAGES } from './i18n'
import { CenturyArrow } from './internal/CenturyArrow'
import { CenturyList } from './internal/CenturyList'
import { CenturyName } from './internal/CenturyName'
import { CenturyStatus } from './internal/CenturyStatus'
import { centuryGestures } from './utils/centuryGestures'

import type { InterfaceSide } from '../../../state/atlasStore'

/** What the selector needs. */
export interface CenturySelectorProps {
  /** The store, read for the years, the year shown and the year asked; written by the year the reader chooses. */
  side: InterfaceSide
}

/**
 * Choosing the century (s15, ATLAS-522): « ‹ XIᵉ siècle › » with the map's year under the name, the two arrows to the
 * nearest century that has a map, the name opening the list of the centuries of `CENTURY_RANGE`, those with no map
 * « à venir ». It replaces the temporary row of years (ATLAS-333).
 *
 * **While a map loads, the selector names the century asked** and says it is busy (`aria-busy`), and every choice is
 * refused (`utils/chooseCentury`). The camera is not touched: only the map changes under it (`app/yearBridge`).
 *
 * **Structure and behaviour only**: the classes and `data-*` attributes are the dressing's hooks
 * (`ui/styles/interface.css`), none of the look is decided here.
 * @param props - the store's interface side
 * @param props.side - the store, read and asked
 * @returns the selector; nothing before the map has shown its first year
 */
export function CenturySelector({ side }: CenturySelectorProps) {
  // Context
  const t = useTranslation(CENTURY_SELECTOR_MESSAGES)

  // Refs
  const rootRef = useRef<HTMLDivElement | null>(null)
  const buttonRef = useRef<HTMLButtonElement | null>(null)
  const listRef = useRef<HTMLUListElement | null>(null)

  // State
  const list = useCenturyList({ root: rootRef, button: buttonRef, list: listRef })

  // Derived
  const view = useCenturyView(side)
  const on = centuryGestures(view, list, side)

  // Render
  if (view.year === null || view.century === null || view.shownYear === null) return null
  return (
    <div
      ref={rootRef}
      role="group"
      aria-label={t('label')}
      aria-busy={view.busy}
      className="atlas-century"
    >
      <CenturyArrow
        direction="previous"
        available={view.previous !== null && !view.busy}
        onPress={on.previous}
      />
      <div className="atlas-century__current">
        <CenturyName
          ref={buttonRef}
          named={{ century: view.century, year: view.year, busy: view.busy }}
          listId={list.open ? list.id : undefined}
          onPress={on.name}
        />
        {list.open && (
          <CenturyList
            ref={listRef}
            id={list.id}
            view={view}
            active={list.active}
            onKeyDown={on.listKeyDown}
            onClick={on.listClick}
          />
        )}
      </div>
      <CenturyStatus shownYear={view.shownYear} loadingYear={view.busy ? view.year : null} />
      <CenturyArrow
        direction="next"
        available={view.next !== null && !view.busy}
        onPress={on.next}
      />
    </div>
  )
}
