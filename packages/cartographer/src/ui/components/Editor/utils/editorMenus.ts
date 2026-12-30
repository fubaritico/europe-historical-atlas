import { STACKING_MOVES } from '@europe-historical-atlas/core/editor/stacking'

import { greyed } from './greyed'
import { territoriesMenu } from './territoriesMenu'

import type { MenuCommand, MenuDefinition, MenuEntry } from '../../MenuBar'
import type { EditorMenuGestures, EditorMenuState, EditorMenuWords } from '../editorMenusProps'

/**
 * The gestures of the map open, in *Fichier* (`s19`, CARTO-536): « Fermer la carte », then the three saves, then
 * « Générer la texture » (ATLAS-598) — greyed on the start screen, where no map is open (the dev's table, CARTO-535).
 * « Fermer la carte » takes no key: ‹cmd+W› is the browser's.
 * @param mapOpen - whether a map is open, or the start screen is up
 * @param gestures - what they do
 * @param words - the words and the keys
 * @returns the five entries
 */
function mapOpenEntries(
  mapOpen: boolean,
  gestures: EditorMenuGestures,
  words: EditorMenuWords
): MenuEntry[] {
  const { action, shortcut } = words
  const entry = (
    id: string,
    label: string,
    keys: MenuCommand['keys'],
    onChoose: () => void
  ): MenuEntry => ({ kind: 'command', id, label, keys, enabled: mapOpen, onChoose })
  return [
    entry('closeMap', action('closeMap'), null, gestures.onCloseMap),
    entry('save', action('save'), shortcut('save'), gestures.onSave),
    entry('saveAs', action('saveAs'), shortcut('saveAs'), gestures.onSaveAs),
    entry('saveCopy', action('saveCopy'), null, gestures.onSaveCopy),
    entry('bakeTexture', action('bakeTexture'), null, gestures.onBakeTexture),
  ]
}

/**
 * What *Fichier* brings into the map open: an image to lay over it (CARTO-697). The CMS's territories come in by the
 * territories' menu (CARTO-795).
 * @param mapOpen - whether a map is open
 * @param gestures - what they do
 * @param words - the words
 * @returns the entry
 */
function intoMapEntries(
  mapOpen: boolean,
  gestures: EditorMenuGestures,
  words: EditorMenuWords
): MenuEntry[] {
  const { action } = words
  return [
    {
      kind: 'command',
      id: 'openImage',
      label: action('openImage'),
      keys: null,
      enabled: mapOpen,
      onChoose: gestures.onOpenImage,
    },
  ]
}

/**
 * The *Fichier* menu: a new map and *Open…* (CARTO-536), which act on the start screen too, then the gestures of the
 * map open — Illustrator's order — then the opening of an image to lay over the map (CARTO-697), and last the choice of
 * the autosave copies (the dev, 2026-11-28), a preference of the tool that acts with no map open too. « Nouvelle carte » takes no key: ‹cmd+N› is the browser's.
 * @param state - whether a map is open, and whether the autosave copies are kept
 * @param gestures - what they do
 * @param words - the words and the keys
 * @returns the menu
 */
function fileMenu(
  state: Pick<EditorMenuState, 'mapOpen' | 'keepAutosaveCopies'>,
  gestures: EditorMenuGestures,
  words: EditorMenuWords
): MenuDefinition {
  const { action, shortcut } = words
  return {
    id: 'file',
    label: action('menuFile'),
    entries: [
      {
        kind: 'command',
        id: 'newMap',
        label: action('newMap'),
        keys: null,
        enabled: true,
        onChoose: gestures.onNewMap,
      },
      {
        kind: 'command',
        id: 'open',
        label: action('open'),
        keys: shortcut('open'),
        enabled: true,
        onChoose: gestures.onOpen,
      },
      { kind: 'separator', id: 'maps' },
      ...mapOpenEntries(state.mapOpen, gestures, words),
      { kind: 'separator', id: 'images' },
      ...intoMapEntries(state.mapOpen, gestures, words),
      { kind: 'separator', id: 'autosave' },
      {
        kind: 'command',
        id: 'keepAutosaveCopies',
        label: action('keepAutosaveCopies'),
        keys: null,
        enabled: true,
        checked: state.keepAutosaveCopies,
        onChoose: gestures.onToggleAutosaveCopies,
      },
    ],
  }
}

/**
 * The copies of the *Édition* menu (the dev, 2026-11-05): « Copier », the territory whole or the points selected, under
 * ‹cmd+C›; « Copier la fiche », the territory selected's sheet alone, under ‹shift+cmd+C›.
 * @param state - what is selected
 * @param gestures - what they do
 * @param words - the words and the keys
 * @returns the two copies
 */
function copyEntries(
  state: EditorMenuState,
  gestures: EditorMenuGestures,
  words: EditorMenuWords
): MenuEntry[] {
  const { action, shortcut } = words
  return [
    {
      kind: 'command',
      id: 'copy',
      label: action('copy'),
      keys: shortcut('copy'),
      enabled: state.canCopy,
      onChoose: gestures.onCopy,
    },
    {
      kind: 'command',
      id: 'copySheet',
      label: action('copySheet'),
      keys: shortcut('copySheet'),
      enabled: state.selected !== null,
      onChoose: gestures.onCopySheet,
    },
  ]
}

/**
 * « Tout sélectionner » — its scope the territory selected, named, so the author sees whose points it takes (the dev,
 * 2026-11-05, `open-outlines.md`); greyed with none selected.
 * @param selected - the territory selected's name, or `null`
 * @param onSelectAll - what it does
 * @param words - the words and the keys
 * @returns the entry
 */
function selectAllEntry(
  selected: string | null,
  onSelectAll: () => void,
  words: EditorMenuWords
): MenuEntry {
  const { action, shortcut } = words
  return {
    kind: 'command',
    id: 'selectAll',
    label: selected === null ? action('selectAll') : action('selectAllOf', { name: selected }),
    keys: shortcut('selectAll'),
    enabled: selected !== null,
    onChoose: onSelectAll,
  }
}

/**
 * The way into the mode of the reference images and back (CARTO-697, the ticket): one entry named after the mode it goes
 * to — « Éditer les images chargées », then « Éditer la carte » — under a hairline.
 * @param imageMode - whether the images are being edited
 * @param onToggle - what choosing it does
 * @param action - the shared actions' labels
 * @returns the separator and the entry
 */
function imageModeEntries(
  imageMode: boolean,
  onToggle: () => void,
  action: EditorMenuWords['action']
): MenuEntry[] {
  return [
    { kind: 'separator', id: 'imageMode' },
    {
      kind: 'command',
      id: 'toggleImageMode',
      label: imageMode ? action('editMap') : action('editImages'),
      keys: null,
      enabled: true,
      onChoose: onToggle,
    },
  ]
}

/**
 * The commands of the image selected, under the way into the images' mode (CARTO-708, the dev, 2026-12-13: « dans les
 * menus … comme pour les États »): its lock, then the four stacking commands with their keys — greyed while no image is
 * selected, each move greyed where it would change nothing.
 * @param image - the image selected's lock and moves, or `null`
 * @param gestures - what they do
 * @param words - the words and the keys
 * @returns the separator and the five entries
 */
function imageEntries(
  image: EditorMenuState['image'],
  gestures: Pick<EditorMenuGestures, 'onToggleImageLock' | 'onArrangeImage'>,
  words: EditorMenuWords
): MenuEntry[] {
  const { action, shortcut } = words
  return [
    { kind: 'separator', id: 'image' },
    {
      kind: 'command',
      id: 'toggleImageLock',
      label: image?.locked === true ? action('unlockImage') : action('lockImage'),
      keys: null,
      enabled: image !== null,
      onChoose: gestures.onToggleImageLock,
    },
    ...STACKING_MOVES.map((move): MenuEntry => ({
      kind: 'command',
      id: `image-${move}`,
      label: action(move),
      keys: shortcut(move),
      enabled: image?.moves[move] === true,
      onChoose: () => {
        gestures.onArrangeImage(move)
      },
    })),
  ]
}

/**
 * What the commands that act on the drawing read while the images are edited: nothing selected, nothing to copy,
 * nothing to paste — the drawing is out of sight, and an edit made there is one the author cannot see (CARTO-697). The
 * history stays as it is: the images are in it.
 * @param state - what the menus read
 * @returns the state the drawing's commands read
 */
function drawingState(state: EditorMenuState): EditorMenuState {
  if (!state.imageMode) return state
  return { ...state, canCopy: false, selected: null, paste: { ...state.paste, enabled: false } }
}

/**
 * The *Édition* menu: the history, copying, the pastes, the way into the images' mode, and the image selected's lock and
 * stacking. The commands that act on the
 * drawing are greyed while the images are edited.
 * @param state - the history, the selection
 * @param gestures - what they do
 * @param words - the words and the keys
 * @returns the menu
 */
function editMenu(
  state: EditorMenuState,
  gestures: EditorMenuGestures,
  words: EditorMenuWords
): MenuDefinition {
  const { action, shortcut } = words
  const drawing = drawingState(state)
  const undo =
    state.undoLabel === null ? action('undo') : action('undoStep', { step: state.undoLabel })
  const redo =
    state.redoLabel === null ? action('redo') : action('redoStep', { step: state.redoLabel })
  return {
    id: 'edit',
    label: action('menuEdit'),
    entries: [
      {
        kind: 'command',
        id: 'undo',
        label: undo,
        keys: shortcut('undo'),
        enabled: state.undoLabel !== null,
        onChoose: gestures.onUndo,
      },
      {
        kind: 'command',
        id: 'redo',
        label: redo,
        keys: shortcut('redo'),
        enabled: state.redoLabel !== null,
        onChoose: gestures.onRedo,
      },
      { kind: 'separator', id: 'history' },
      ...copyEntries(drawing, gestures, words),
      selectAllEntry(drawing.selected, gestures.onSelectAll, words),
      { kind: 'separator', id: 'clipboard' },
      // One paste, named after what the clipboard holds (the dev, 2026-11-05: « le menu Edit s'adapte »).
      {
        kind: 'command',
        id: 'paste',
        label: state.paste.label,
        keys: shortcut('paste'),
        enabled: drawing.paste.enabled,
        onChoose: gestures.onPaste,
      },
      ...imageModeEntries(state.imageMode, gestures.onToggleImageMode, action),
      ...imageEntries(state.image, gestures, words),
    ],
  }
}

/**
 * The Cartographer's menus, left to right — *Fichier*, *Édition* (CARTO-345, `files/plans/cartographer/
 * copy-paste-between-maps.md`, « The menu bar »), *Territoires* (CARTO-795).
 * @param state - what the menus read of the editor
 * @param gestures - what their commands do
 * @param words - the words and the keys
 * @returns the menus
 */
export function editorMenus(
  state: EditorMenuState,
  gestures: EditorMenuGestures,
  words: EditorMenuWords
): MenuDefinition[] {
  const edit = editMenu(state, gestures, words)
  const territories = territoriesMenu(state, gestures, words)
  // No map, nothing to edit: both greyed whole, never hidden (the dev's table, CARTO-535). The territories are out of sight
  // while the images are edited: their menu waits too.
  return [
    fileMenu(state, gestures, words),
    ...(state.mapOpen ? [edit] : greyed([edit])),
    ...(state.mapOpen && !state.imageMode ? [territories] : greyed([territories])),
  ]
}
