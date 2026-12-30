import { useState } from 'react'

import { LIST_ROW_HEIGHT } from '../../../utils/rowWindow'
import { formToOpen, listKeyAction } from '../utils/listKeys'
import { optionId } from '../utils/optionId'

import type { ViewportPoint } from '../../../../viewport/viewport'
import type { TerritoryRow } from '../../../utils/territoryRows'
import type { KeyboardEvent } from 'react'

/**
 * Whether a key asks for the context menu — the platform's two ways.
 * @param event - the key event
 * @returns `true` for the menu key and ‹shift+F10›
 */
function asksForMenu(event: KeyboardEvent<HTMLUListElement>): boolean {
  return event.key === 'ContextMenu' || (event.shiftKey && event.key === 'F10')
}

/** What the keys do on a row, reported to the list's owner. */
export interface ListCursorActions {
  /** A row chosen. */
  readonly onChoose: (id: string) => void
  /** A row's menu asked for, with where to open it, in viewport pixels. */
  readonly onMenu: (id: string, at: ViewportPoint) => void
  /** A row's form asked for. */
  readonly onEdit: (id: string) => void
  /** The cursor went to a row, given its index: focus stays on the list, so nothing scrolls by itself. */
  readonly onMove: (index: number) => void
}

/** The keys' cursor: where it is, and what a key does. */
export interface ListCursor {
  /** The territory it is on, or `null` before any move. */
  readonly activeId: string | null
  /** Its index among the rows shown, `-1` when not shown. */
  readonly active: number
  /** What a key pressed on the list does. */
  readonly onKeyDown: (event: KeyboardEvent<HTMLUListElement>) => void
}

/**
 * Where a row's menu opens from the keyboard: under the row — or, scrolled so far that it is not in the page
 * (`rowWindow`), at the edge of the list it lies beyond.
 * @param list - the list
 * @param id - the row's territory
 * @param index - its place among the rows shown
 * @returns the point, in viewport pixels
 */
function menuPoint(list: HTMLElement, id: string, index: number): ViewportPoint {
  const option = document.getElementById(optionId(id))
  if (option !== null) {
    const box = option.getBoundingClientRect()
    return { x: box.left, y: box.bottom }
  }
  const box = list.getBoundingClientRect()
  const bottom = box.top + (index + 1) * LIST_ROW_HEIGHT - list.scrollTop
  return { x: box.left, y: Math.min(box.bottom, Math.max(box.top, bottom)) }
}

/**
 * Open a row's menu from the keyboard, on the row the keys are on — or the target's, when the keys
 * have not moved yet. With neither, there is no row to arrange, and it says so.
 * @param list - the list
 * @param rows - the rows shown
 * @param id - the row's territory, or `null`
 * @param onMenu - where to ask for the menu
 */
function menuFromKeys(
  list: HTMLElement,
  rows: readonly TerritoryRow[],
  id: string | null,
  onMenu: ListCursorActions['onMenu']
): void {
  const index = rows.findIndex((row) => row.id === id)
  if (id === null || index < 0) {
    console.warn('[Cartographer] no territory to arrange: move to a row first.')
    return
  }
  onMenu(id, menuPoint(list, id, index))
}

/**
 * The keys' cursor over the rows: which row it is on, kept in view, and what each key does — ↑ ↓ Home
 * End move it, ‹enter› or ‹space› choose, ‹shift+F10› or the menu key open the row's menu. **‹enter› on the territory
 * already chosen opens its form** (the dev, 2026-10-29: *« quand je sélectionne un item dans la liste […] si
 * j'appuie sur la touche entrée, il faut que ça ouvre la modale »*): chosen with the pointer, the keys have not moved,
 * and ‹enter› read nothing; so the keys' row is the target until they move, as for the menu, and a second ‹enter›
 * after choosing one with the keys opens it too.
 *
 * **It holds a territory's id, not a position**: a row inserted or undone above it must not move the
 * cursor onto another territory (QUAL-003).
 * @param rows - the rows, in the list's order
 * @param targetId - the target, where the menu opens before the keys have moved
 * @param on - what the keys do on a row: choose it, open its menu or its form, bring it into view
 * @returns the active id, its position, and the key handler
 */
export function useListCursor(
  rows: readonly TerritoryRow[],
  targetId: string | null,
  on: ListCursorActions
): ListCursor {
  // State
  const [activeId, setActiveId] = useState<string | null>(null)

  // Derived
  const active = rows.findIndex((row) => row.id === activeId)

  // Handlers
  const onKeyDown = (event: KeyboardEvent<HTMLUListElement>) => {
    if (asksForMenu(event)) {
      event.preventDefault()
      menuFromKeys(event.currentTarget, rows, activeId ?? targetId, on.onMenu)
      return
    }
    // ‹cmd+↑› and its kin restack the selected territory (`stackingShortcut`); the cursor stays where it is.
    if (event.metaKey || event.ctrlKey) return
    const opened = formToOpen(event.key, activeId, targetId)
    if (opened !== null) {
      event.preventDefault()
      on.onEdit(opened)
      return
    }
    const action = listKeyAction(active, event.key, rows.length)
    if (action === null) return
    event.preventDefault()
    const row = rows['move' in action ? action.move : action.choose]
    if (row === undefined) return
    if ('move' in action) {
      setActiveId(row.id)
      on.onMove(action.move)
    } else on.onChoose(row.id)
  }

  // Return
  return { activeId, active, onKeyDown }
}
