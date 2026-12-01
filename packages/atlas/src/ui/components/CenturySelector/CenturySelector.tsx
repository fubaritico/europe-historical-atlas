import { useRef } from 'react'

import { useTranslation } from '../../hooks/useTranslation'

import { useCenturyList } from './hooks/useCenturyList'
import { useCenturyView } from './hooks/useCenturyView'
import { CENTURY_SELECTOR_MESSAGES } from './i18n'
import { CenturyArrow } from './internal/CenturyArrow'
import { CenturyBox } from './internal/CenturyBox'
import { CenturyList } from './internal/CenturyList'
import { CenturyName } from './internal/CenturyName'
import { CenturyStatus } from './internal/CenturyStatus'
import { centuryGestures } from './utils/centuryGestures'

import type { InterfaceSide } from '../../../state/atlasStore'

/** Where the selector stands on the screen — the list opens away from that edge. */
export type CenturySelectorPlace = 'top' | 'bottom'

/** What the selector needs. */
export interface CenturySelectorProps {
  /** The store, read for the years, the year shown and the year asked; written by the year the reader chooses. */
  side: InterfaceSide
  /**
   * Where it stands: at the top, the list opens under it, sliding down; at the bottom, above it, sliding up (the dev,
   * 2026-11-30, ATLAS-609).
   */
  place: CenturySelectorPlace
}

/**
 * Choosing the century (s15, ATLAS-522): « ‹ XIᵉ siècle › » with the map's year under the name, the two arrows to the
 * nearest century that has a map, the name opening the list of the centuries of `CENTURY_RANGE`, those with no map
 * « à venir ». It replaces the temporary row of years (ATLAS-333).
 *
 * **While a map loads, the selector names the century asked** and says it is busy (`aria-busy`), and every choice is
 * refused (`utils/chooseCentury`). The camera is not touched: only the map changes under it (`app/yearBridge`).
 *
 * **Dressed as lot B's capsule** (plates 6 and `CenturyB`, ATLAS-609): the list in the frame « Palmette » (the dev,
 * 2026-11-30, a variant to choose again later), **hung on the capsule** — it slides under it and stops with its edge at
 * the capsule's middle (plate `OrnamentAstrideB`), so the list is the capsule's sibling, never its child. The classes and `data-*` attributes are the dressing's hooks
 * (`ui/styles/interface.css`).
 * @param props - the store's interface side and the selector's place
 * @param props.side - the store, read and asked
 * @param props.place - where it stands, top or bottom
 * @returns the selector; nothing before the map has shown its first year
 */
export function CenturySelector({ side, place }: CenturySelectorProps) {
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
    <div ref={rootRef} className="atlas-century" data-place={place}>
      <div
        role="group"
        aria-label={t('label')}
        aria-busy={view.busy}
        className="atlas-century__capsule"
      >
        <CenturyArrow
          direction="previous"
          available={view.previous !== null && !view.busy}
          onPress={on.previous}
        />
        <CenturyName
          ref={buttonRef}
          named={{ century: view.century, year: view.year, busy: view.busy }}
          listId={list.open ? list.id : undefined}
          onPress={on.name}
        />
        <CenturyStatus shownYear={view.shownYear} loadingYear={view.busy ? view.year : null} />
        <CenturyArrow
          direction="next"
          available={view.next !== null && !view.busy}
          onPress={on.next}
        />
        <span className="atlas-century__side l" aria-hidden="true" />
        <span className="atlas-century__side r" aria-hidden="true" />
      </div>
      <CenturyBox list={list}>
        <CenturyList
          ref={listRef}
          id={list.id}
          view={view}
          active={list.active}
          onKeyDown={on.listKeyDown}
          onClick={on.listClick}
        />
      </CenturyBox>
    </div>
  )
}
