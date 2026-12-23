import { STACKING_MOVES } from '@europe-historical-atlas/core/editor/stacking'

import type { MenuCommand, MenuDefinition, MenuEntry } from '../../MenuBar'
import type { EditorMenuGestures, EditorMenuState, EditorMenuWords } from '../editorMenusProps'

/** What each part of the menu is built from. */
interface Parts {
  /** What is selected, and what the clipboard holds. */
  state: Pick<EditorMenuState, 'selected' | 'paste' | 'polities'>
  /** What the commands do. */
  gestures: Pick<EditorMenuGestures, 'polities' | 'onImportPolities'>
  /** The words and the keys. */
  words: EditorMenuWords
  /** Whether one polity is selected, and one only. */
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
 * Bring a polity in, and its sheet: a new one, the CMS's; its properties, its synchronisation.
 * @param parts - what the menu is built from
 * @returns the two groups, each closed by a hairline
 */
function sheetEntries(parts: Parts): MenuEntry[] {
  const { state, gestures, one } = parts
  const { action } = parts.words
  const to = gestures.polities
  return [
    command('newPolity', action('newPolity'), true, to.onNew),
    command('importPolities', action('importPolities'), true, gestures.onImportPolities),
    { kind: 'separator', id: 'sheet' },
    command('editPolity', action('editProperties'), one, to.onEdit),
    command('syncPolity', action('syncPolity'), one && state.polities.canSync, to.onSync),
    { kind: 'separator', id: 'polityClipboard' },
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
  const { onCopy, onCopySheet, onPaste } = gestures.polities
  const copy = action(several ? 'copy' : 'copyPolity')
  return [
    command('copyPolity', copy, one || several, onCopy, shortcut('copy')),
    command('copyPolitySheet', action('copySheet'), one, onCopySheet, shortcut('copySheet')),
    command('pastePolity', state.paste.label, state.paste.enabled, onPaste, shortcut('paste')),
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
      `polity-${move}`,
      action(move),
      one && state.polities.moves?.[move] === true,
      () => {
        gestures.polities.onArrange(move)
      },
      shortcut(move)
    )
  )
  return [...moves, { kind: 'separator', id: 'removal' }]
}

/**
 * The *Entités politiques* menu (CARTO-795; the dev, 2026-12-23: *« les entités sont un thème en eux-mêmes »*): everything
 * done to a polity from anywhere in the editor, in one place — bring one in, its sheet, the clipboard, its place in the
 * stack, take it away. The same labels and keys as the contextual menu of `{Polities}`, whose commands it repeats for
 * the polity selected.
 *
 * **A choice of several** (`s26`) is copied and deleted; the rest asks for one polity, and is greyed.
 * @param state - what is selected, and what the clipboard holds
 * @param gestures - what the commands do
 * @param words - the words and the keys
 * @returns the menu
 */
export function politiesMenu(
  state: Pick<EditorMenuState, 'selected' | 'paste' | 'polities'>,
  gestures: Pick<EditorMenuGestures, 'polities' | 'onImportPolities'>,
  words: EditorMenuWords
): MenuDefinition {
  const { action } = words
  const { chosen } = state.polities
  const several = chosen > 1
  const one = state.selected !== null && !several
  const parts: Parts = { state, gestures, words, one, several }
  const removal = action('deletePolities', { count: several ? chosen : 1 })
  return {
    id: 'polities',
    label: action('menuPolities'),
    entries: [
      ...sheetEntries(parts),
      ...clipboardEntries(parts),
      ...stackEntries(parts),
      command('deletePolity', removal, one || several, gestures.polities.onDelete),
    ],
  }
}
