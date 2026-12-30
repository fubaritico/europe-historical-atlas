import { STACKING_MOVES } from '@europe-historical-atlas/core/editor/stacking'

import type { MenuCommand, MenuDefinition, MenuEntry } from '../../MenuBar'
import type { EditorMenuGestures, EditorMenuState, EditorMenuWords } from '../editorMenusProps'

/** What each part of the menu is built from. */
interface Parts {
  /** What is selected, and what the clipboard holds. */
  state: Pick<EditorMenuState, 'selected' | 'paste' | 'territories'>
  /** What the commands do. */
  gestures: Pick<EditorMenuGestures, 'territories' | 'onImportTerritories'>
  /** The words and the keys. */
  words: EditorMenuWords
  /** Whether one territory is selected, and one only. */
  one: boolean
  /** Whether several are chosen together (`s26`). */
  several: boolean
}

/**
 * A command's line.
 * @param id - the command
 * @param label - its name
 * @param enabled - whether it can act
 * @param onChoose - what it does
 * @param keys - its shortcut, when it has one
 * @returns the line
 */
function command(
  id: string,
  label: string,
  enabled: boolean,
  onChoose: () => void,
  keys: MenuCommand['keys'] = null
): MenuEntry {
  return { kind: 'command', id, label, keys, enabled, onChoose }
}

/**
 * Bring a territory in, and its sheet: a new one, the CMS's; its properties, its synchronisation.
 * @param parts - what the menu is built from
 * @returns the two groups, each closed by a hairline
 */
function sheetEntries(parts: Parts): MenuEntry[] {
  const { state, gestures, one } = parts
  const { action } = parts.words
  const to = gestures.territories
  return [
    command('newTerritory', action('newTerritory'), true, to.onNew),
    command('importTerritories', action('importTerritories'), true, gestures.onImportTerritories),
    { kind: 'separator', id: 'sheet' },
    command('editTerritory', action('editProperties'), one, to.onEdit),
    command('syncTerritory', action('syncTerritory'), one && state.territories.canSync, to.onSync),
    { kind: 'separator', id: 'territoryClipboard' },
  ]
}

/**
 * The clipboard's three commands, as the contextual menu's.
 * @param parts - what the menu is built from
 * @returns the group, closed by a hairline
 */
function clipboardEntries(parts: Parts): MenuEntry[] {
  const { state, gestures, words, one, several } = parts
  const { action, shortcut } = words
  const { onCopy, onCopySheet, onPaste } = gestures.territories
  const copy = action(several ? 'copy' : 'copyTerritory')
  return [
    command('copyTerritory', copy, one || several, onCopy, shortcut('copy')),
    command('copyTerritorySheet', action('copySheet'), one, onCopySheet, shortcut('copySheet')),
    command('pasteTerritory', state.paste.label, state.paste.enabled, onPaste, shortcut('paste')),
    { kind: 'separator', id: 'stack' },
  ]
}

/**
 * The four stacking moves, those that would change nothing greyed.
 * @param parts - what the menu is built from
 * @returns the group, closed by a hairline
 */
function stackEntries(parts: Parts): MenuEntry[] {
  const { state, gestures, words, one } = parts
  const { action, shortcut } = words
  const moves = STACKING_MOVES.map((move) =>
    command(
      `territory-${move}`,
      action(move),
      one && state.territories.moves?.[move] === true,
      () => {
        gestures.territories.onArrange(move)
      },
      shortcut(move)
    )
  )
  return [...moves, { kind: 'separator', id: 'removal' }]
}

/**
 * The *Territoires* menu (CARTO-795; the dev, 2026-12-23: *« les entités sont un thème en eux-mêmes »*): everything
 * done to a territory from anywhere in the editor, in one place — bring one in, its sheet, the clipboard, its place in the
 * stack, take it away. The same labels and keys as the contextual menu of `{Territories}`, whose commands it repeats for
 * the territory selected.
 *
 * **A choice of several** (`s26`) is copied and deleted; the rest asks for one territory, and is greyed.
 * @param state - what is selected, and what the clipboard holds
 * @param gestures - what the commands do
 * @param words - the words and the keys
 * @returns the menu
 */
export function territoriesMenu(
  state: Pick<EditorMenuState, 'selected' | 'paste' | 'territories'>,
  gestures: Pick<EditorMenuGestures, 'territories' | 'onImportTerritories'>,
  words: EditorMenuWords
): MenuDefinition {
  const { action } = words
  const { chosen } = state.territories
  const several = chosen > 1
  const one = state.selected !== null && !several
  const parts: Parts = { state, gestures, words, one, several }
  const removal = action('deleteTerritories', { count: several ? chosen : 1 })
  return {
    id: 'territories',
    label: action('menuTerritories'),
    entries: [
      ...sheetEntries(parts),
      ...clipboardEntries(parts),
      ...stackEntries(parts),
      command('deleteTerritory', removal, one || several, gestures.territories.onDelete),
    ],
  }
}
