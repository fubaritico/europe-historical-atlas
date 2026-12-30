import { isSeveral } from '../../../../state/territoryChoice'
import { useLocale } from '../../../hooks/useLocale'
import { useShortcut } from '../../../hooks/useShortcut'
import { useTranslation } from '../../../hooks/useTranslation'
import { ACTION_MESSAGES } from '../../../i18n/actions'
import { pasteCommand } from '../../../utils/pasteCommand'
import { MenuBar } from '../../MenuBar'
import { useTerritoriesMenuState } from '../hooks/useTerritoriesMenuState'
import { EDITOR_MESSAGES } from '../i18n'
import { editorMenus } from '../utils/editorMenus'
import { greyed } from '../utils/greyed'
import { imageMenuState } from '../utils/imageMenuState'
import { menuGestures } from '../utils/menuGestures'
import { territoryGestures } from '../utils/territoryGestures'

import type { HistoryRelay } from '../../../../canvas/history/historyRelay'
import type { CartographerStoreHook } from '../../../../state/store'
import type { EditorMenuGestures } from '../editorMenusProps'

/** What the menu bar's binding needs: the store, the canvas's history, and the gestures. */
export interface MenuBarPanelProps extends Omit<
  EditorMenuGestures,
  | 'onUndo'
  | 'onRedo'
  | 'onToggleAutosaveCopies'
  | 'onToggleImageMode'
  | 'onToggleImageLock'
  | 'onArrangeImage'
  | 'territories'
> {
  /** The store the history's state, the selection and the choice of the autosave copies are read from. */
  store: CartographerStoreHook
  /** The canvas's undo and redo, gesture first — never `store.undo()` straight (ARCH-101). */
  history: HistoryRelay
  /** Nobody signed in (CARTO-535): the menus greyed whole, their titles shown and shut (CARTO-555). */
  disabled?: boolean
  /** Whether a map is open — `false` on the start screen, where a new map and *Open…* alone act (CARTO-536). */
  mapOpen: boolean
  /** Says what a stacking command did — on an image (CARTO-708), on a territory (CARTO-795) — in the status bar's result zone. */
  onResult: (message: string) => void
}

/**
 * The menu bar, bound to the store (CARTO-345): the one place it knows there is a store. `MenuBar` takes menus; this
 * reads the history, the selection and what the clipboard holds — as the root mirrors it into the store, the one
 * route every menu reads it by (`clipboardSlice`) — and builds them (`utils/editorMenus`).
 * @param props - the store, the relay and the gestures
 * @param props.store - the store
 * @param props.history - the canvas's undo and redo
 * @param props.disabled - nobody signed in: the menus greyed whole
 * @param props.mapOpen - whether a map is open — Édition and Territoires greyed whole on the start screen
 * @param props.onResult - says what a stacking command did, on an image or a territory
 * @returns the menu bar
 */
export function MenuBarPanel({
  store,
  history,
  disabled,
  mapOpen,
  onResult,
  ...gestures
}: MenuBarPanelProps) {
  // Store
  const undoLabel = store((state) => state.undoLabel)
  const redoLabel = store((state) => state.redoLabel)
  // Two points or more, or a choice of several territories (CARTO-769, `s26`) — copied without a territory selected.
  const copiesMany = store((state) => state.selectedAnchors.length >= 2 || isSeveral(state.choice))
  // What the clipboard holds, as the root mirrors it — the one route every menu reads it by (`clipboardSlice`).
  const held = store((state) => state.held)
  const keepCopies = store((state) => state.keepAutosaveCopies)
  // CARTO-600: while the map opens, the menus are greyed whole — nothing to close nor save yet.
  const opening = store((state) => state.mapOpening)
  const imageMode = store((state) => state.imageMode)
  const images = store((state) => state.images)
  const selectedImageId = store((state) => state.selectedImageId)
  // A string, compared by value: run again at every change of the store, so a renamed territory is seen at once.
  const selected = store(
    (state) => state.document.territories.find((each) => each.id === state.target)?.name ?? null
  )
  const territories = useTerritoriesMenuState(store)

  // Context
  const t = useTranslation(EDITOR_MESSAGES)
  const action = useTranslation(ACTION_MESSAGES)
  const shortcut = useShortcut()
  const locale = useLocale()

  // Derived
  const own = menuGestures(store, history, { onResult, locale })
  const menus = editorMenus(
    {
      mapOpen,
      undoLabel,
      redoLabel,
      selected,
      canCopy: selected !== null || copiesMany,
      paste: pasteCommand(held, selected, action),
      keepAutosaveCopies: keepCopies,
      imageMode,
      image: imageMenuState(imageMode, images, selectedImageId),
      territories,
    },
    { ...gestures, ...own, territories: territoryGestures(store, gestures, { onResult, locale }) },
    { action, shortcut }
  )

  // Render
  return (
    <MenuBar label={t('menuBar')} menus={disabled === true || opening ? greyed(menus) : menus} />
  )
}
