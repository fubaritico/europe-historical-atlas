import { useShortcut } from '../../../hooks/useShortcut'
import { useTranslation } from '../../../hooks/useTranslation'
import { ACTION_MESSAGES } from '../../../i18n/actions'
import { pasteCommand } from '../../../utils/pasteCommand'
import { MenuBar } from '../../MenuBar'
import { EDITOR_MESSAGES } from '../i18n'
import { editorMenus } from '../utils/editorMenus'
import { greyed } from '../utils/greyed'

import type { HistoryRelay } from '../../../../canvas/history/historyRelay'
import type { CartographerStoreHook } from '../../../../state/store'
import type { EditorMenuGestures } from '../editorMenusProps'

/** What the menu bar's binding needs: the store, the canvas's history, and the gestures. */
export interface MenuBarPanelProps extends Omit<
  EditorMenuGestures,
  'onUndo' | 'onRedo' | 'onToggleAutosaveCopies'
> {
  /** The store the history's state, the selection and the choice of the autosave copies are read from. */
  store: CartographerStoreHook
  /** The canvas's undo and redo, gesture first — never `store.undo()` straight (ARCH-101). */
  history: HistoryRelay
  /** Nobody signed in (CARTO-535): the menus greyed whole, their titles shown and shut (CARTO-555). */
  disabled?: boolean
  /** Whether a map is open — `false` on the start screen, where a new map and *Open…* alone act (CARTO-536). */
  mapOpen: boolean
}

/**
 * The menu bar, bound to the store (CARTO-345): the one place it knows there is a store. `MenuBar` takes menus; this
 * reads the history, the selection and what the clipboard holds — as the root mirrors it into the store, the one
 * route every menu reads it by (`clipboardSlice`) — and builds them (`utils/editorMenus`).
 * @param props - the store, the relay and the gestures
 * @param props.store - the store
 * @param props.history - the canvas's undo and redo
 * @param props.disabled - nobody signed in: the menus greyed whole
 * @param props.mapOpen - whether a map is open — Édition greyed whole on the start screen
 * @returns the menu bar
 */
export function MenuBarPanel({
  store,
  history,
  disabled,
  mapOpen,
  ...gestures
}: MenuBarPanelProps) {
  // Store
  const undoLabel = store((state) => state.undoLabel)
  const redoLabel = store((state) => state.redoLabel)
  const anchors = store((state) => state.selectedAnchors.length)
  // What the clipboard holds, as the root mirrors it — the one route every menu reads it by (`clipboardSlice`).
  const held = store((state) => state.held)
  const keepCopies = store((state) => state.keepAutosaveCopies)
  // A string, compared by value: run again at every change of the store, so a renamed polity is seen at once.
  const selected = store(
    (state) => state.document.polities.find((each) => each.id === state.target)?.name ?? null
  )

  // Context
  const t = useTranslation(EDITOR_MESSAGES)
  const action = useTranslation(ACTION_MESSAGES)
  const shortcut = useShortcut()

  // Handlers

  const handleUndo = () => {
    history.run('undo')
  }
  const handleRedo = () => {
    history.run('redo')
  }
  const handleToggleAutosaveCopies = () => {
    store.getState().setKeepAutosaveCopies(!store.getState().keepAutosaveCopies)
  }

  // Derived
  const menus = editorMenus(
    {
      mapOpen,
      undoLabel,
      redoLabel,
      selected,
      canCopy: selected !== null || anchors >= 2,
      paste: pasteCommand(held, selected, action),
      keepAutosaveCopies: keepCopies,
    },
    {
      ...gestures,
      onUndo: handleUndo,
      onRedo: handleRedo,
      onToggleAutosaveCopies: handleToggleAutosaveCopies,
    },
    { action, shortcut }
  )

  // Render
  return <MenuBar label={t('menuBar')} menus={disabled === true ? greyed(menus) : menus} />
}
