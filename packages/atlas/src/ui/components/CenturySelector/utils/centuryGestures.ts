import { CENTURY_LIST_COLUMNS } from '../centuryEntry'

import { chooseCentury } from './chooseCentury'
import { listKeyAction } from './listKeyAction'

import type { InterfaceSide } from '../../../../state/atlasStore'
import type { CenturyView } from '../centuryView'
import type { CenturyListState } from '../hooks/useCenturyList'
import type { KeyboardEvent, MouseEvent } from 'react'

/** The selector's gestures, one per element. */
export interface CenturyGestures {
  /** « ‹ »: the nearest century before with a map. */
  readonly previous: () => void
  /** « › »: the nearest century after with a map. */
  readonly next: () => void
  /** The century's name: open the list on the century shown, or close it — never opened while a map loads. */
  readonly name: () => void
  /** A key in the list — every key stops there, kept from the map's camera, its zoom and its ‹escape›. */
  readonly listKeyDown: (event: KeyboardEvent<HTMLUListElement>) => void
  /** A click in the list, its line read from `data-century`. */
  readonly listClick: (event: MouseEvent<HTMLUListElement>) => void
}

/**
 * The selector's gestures, over its view, its list and the store.
 * @param view - what the selector shows
 * @param list - the list's state
 * @param side - the store, asked for the year chosen
 * @returns one gesture per element
 */
export function centuryGestures(
  view: CenturyView,
  list: CenturyListState,
  side: InterfaceSide
): CenturyGestures {
  const context = { side, shownYear: view.shownYear, busy: view.busy }
  const { entries } = view
  return {
    previous: () => {
      chooseCentury(context, view.previous)
    },
    next: () => {
      chooseCentury(context, view.next)
    },
    name: () => {
      if (list.open) list.close(true)
      // While a map loads the navigation is off (the dev, 2026-11-29): the list does not open; one open closes.
      else if (view.busy)
        console.warn('[atlas] a map is loading: the list of the centuries stays closed')
      else
        list.openAt(
          Math.max(
            0,
            entries.findIndex((entry) => entry.century === view.century)
          )
        )
    },
    listKeyDown: (event) => {
      // Every key stops here — the map's zoom keys too (review A11Y-003); only ‹tab› keeps its own action, the focus
      // going on.
      event.stopPropagation()
      const action = listKeyAction(event.key, list.active, entries.length, CENTURY_LIST_COLUMNS)
      if (action === null) return
      if (action.kind === 'close' && !action.refocus) {
        list.close(false)
        return
      }
      event.preventDefault()
      if (action.kind === 'move') list.moveTo(action.to)
      if (action.kind === 'close') list.close(true)
      if (action.kind === 'choose' && chooseCentury(context, entries[list.active])) list.close(true)
    },
    listClick: (event) => {
      const option = event.target instanceof Element ? event.target.closest('[data-century]') : null
      if (!(option instanceof HTMLElement)) return
      const at = entries.findIndex((entry) => String(entry.century) === option.dataset.century)
      list.moveTo(at)
      if (chooseCentury(context, entries[at])) list.close(true)
    },
  }
}
