import { describe, expect, it, vi } from 'vitest'

import { createTranslator } from '@europe-historical-atlas/core/i18n/catalogue'

import { shortcutText } from '../../../../i18n/commandKeys'
import { ACTION_MESSAGES } from '../../../i18n/actions'

import { editorMenus } from './editorMenus'

import type { MenuCommand, MenuDefinition } from '../../MenuBar'
import type { EditorMenuGestures, EditorMenuState } from '../editorMenusProps'

/** The French words, on a Mac. */
const WORDS = {
  action: createTranslator(ACTION_MESSAGES, 'fr'),
  shortcut: (command: Parameters<typeof shortcutText>[0]) => shortcutText(command, 'mac', 'fr'),
}

/**
 * Gestures that record nothing.
 * @returns the gestures
 */
function gestures(): EditorMenuGestures {
  return {
    polities: {
      onNew: vi.fn(),
      onEdit: vi.fn(),
      onSync: vi.fn(),
      onCopy: vi.fn(),
      onCopySheet: vi.fn(),
      onPaste: vi.fn(),
      onArrange: vi.fn(),
      onDelete: vi.fn(),
    },
    onNewMap: vi.fn(),
    onCloseMap: vi.fn(),
    onOpen: vi.fn(),
    onSave: vi.fn(),
    onSaveAs: vi.fn(),
    onSaveCopy: vi.fn(),
    onBakeTexture: vi.fn(),
    onOpenImage: vi.fn(),
    onImportPolities: vi.fn(),
    onToggleImageMode: vi.fn(),
    onUndo: vi.fn(),
    onRedo: vi.fn(),
    onCopy: vi.fn(),
    onPaste: vi.fn(),
    onSelectAll: vi.fn(),
    onCopySheet: vi.fn(),
    onToggleAutosaveCopies: vi.fn(),
    onToggleImageLock: vi.fn(),
    onArrangeImage: vi.fn(),
  }
}

/**
 * The menus for a state, nothing in the history and nothing selected unless said.
 * @param over - what to change
 * @param to - the gestures
 * @returns the menus
 */
function menus(over: Partial<EditorMenuState> = {}, to = gestures()): MenuDefinition[] {
  return editorMenus(
    {
      mapOpen: true,
      undoLabel: null,
      redoLabel: null,
      selected: null,
      canCopy: false,
      paste: { label: 'Coller', enabled: false },
      keepAutosaveCopies: false,
      imageMode: false,
      image: null,
      polities: { moves: null, chosen: 0, canSync: true },
      ...over,
    },
    to,
    WORDS
  )
}

/**
 * A command of a menu, by its id.
 * @param all - the menus
 * @param id - the command
 * @returns the command
 */
function find(all: MenuDefinition[], id: string): MenuCommand {
  const found = all.flatMap((menu) => menu.entries).find((entry) => entry.id === id)
  if (found?.kind !== 'command') throw new Error(`no command ${id}`)
  return found
}

describe('editorMenus', () => {
  describe('happy path', () => {
    it('gives Fichier, Édition and Entités politiques, left to right', () => {
      expect(menus().map((menu) => menu.label)).toEqual([
        'Fichier',
        'Édition',
        'Entités politiques',
      ])
    })

    it('shows each command of Fichier with its keys, in Illustrator’s order', () => {
      const file = menus()[0]?.entries.map((entry) =>
        entry.kind === 'command' ? [entry.label, entry.keys?.shown ?? null] : entry.kind
      )

      expect(file).toEqual([
        ['Nouvelle carte…', null],
        ['Ouvrir…', '⌘O'],
        'separator',
        ['Fermer la carte', null],
        ['Enregistrer', '⌘S'],
        ['Enregistrer sous…', '⇧⌘S'],
        ['Enregistrer une copie', null],
        ['Générer la texture', null],
        'separator',
        ['Ouvrir une image…', null],
        'separator',
        ['Garder une copie à chaque ouverture', null],
      ])
    })

    // The dev, 2026-11-28: the autosave copies on or off, off by default.
    it('shows « Garder une copie à chaque ouverture » unticked while the copies are off', () => {
      expect(find(menus(), 'keepAutosaveCopies').checked).toBe(false)
    })

    it('ticks it while the copies are kept, and toggles them through its gesture', () => {
      const to = gestures()
      const entry = find(menus({ keepAutosaveCopies: true }, to), 'keepAutosaveCopies')
      entry.onChoose()

      expect(entry.checked).toBe(true)
      expect(to.onToggleAutosaveCopies).toHaveBeenCalledOnce()
    })

    it('runs « Ouvrir une image… » through its gesture (CARTO-697)', () => {
      const to = gestures()
      find(menus({}, to), 'openImage').onChoose()

      expect(to.onOpenImage).toHaveBeenCalledOnce()
    })

    it('runs « Importer des pays… » through its gesture (CARTO-736)', () => {
      const to = gestures()
      find(menus({}, to), 'importPolities').onChoose()

      expect(to.onImportPolities).toHaveBeenCalledOnce()
    })

    it('runs « Nouvelle carte… » and « Fermer la carte » through their gestures (CARTO-536)', () => {
      const to = gestures()
      const all = menus({}, to)
      find(all, 'newMap').onChoose()
      find(all, 'closeMap').onChoose()

      expect(to.onNewMap).toHaveBeenCalledOnce()
      expect(to.onCloseMap).toHaveBeenCalledOnce()
    })
  })

  // CARTO-697, the ticket: one entry of Édition changes the mode, and takes the name of the mode it goes to.
  describe('the images’ mode (CARTO-697)', () => {
    it('offers « Éditer les images chargées » while the map is edited, and runs the mode’s gesture', () => {
      const to = gestures()
      const entry = find(menus({}, to), 'toggleImageMode')
      entry.onChoose()

      expect([entry.label, entry.enabled, entry.keys]).toEqual([
        'Éditer les images chargées',
        true,
        null,
      ])
      expect(to.onToggleImageMode).toHaveBeenCalledOnce()
    })

    it('offers « Éditer la carte » while the images are edited', () => {
      expect(find(menus({ imageMode: true }), 'toggleImageMode').label).toBe('Éditer la carte')
    })

    it('greys what acts on the drawing while the images are edited, and keeps the history', () => {
      const lit = {
        canCopy: true,
        selected: 'France',
        undoLabel: 'a step',
        redoLabel: 'a step',
        paste: { label: 'Paste', enabled: true },
      }
      const enabled = (imageMode: boolean) =>
        ['copy', 'copySheet', 'selectAll', 'paste', 'undo', 'redo'].map(
          (id) => find(menus({ ...lit, imageMode }), id).enabled
        )

      expect(enabled(false)).toEqual([true, true, true, true, true, true])
      expect(enabled(true)).toEqual([false, false, false, false, true, true])
    })

    it('stands under the paste, apart by a hairline', () => {
      const edit = menus()[1]?.entries.map((entry) => entry.id)

      expect(edit?.slice(-9, -6)).toEqual(['paste', 'imageMode', 'toggleImageMode'])
    })
  })

  describe('the image selected (CARTO-708)', () => {
    const MOVES = { front: true, forward: true, backward: false, back: false }

    it('offers the lock and the four moves under the way into the mode, each move enabled where it changes something', () => {
      const edit = menus({ imageMode: true, image: { locked: false, moves: MOVES } })[1]?.entries
      const tail = edit
        ?.slice(-5)
        .flatMap((entry) =>
          entry.kind === 'command' ? [[entry.id, entry.label, entry.enabled]] : []
        )

      expect(tail).toEqual([
        ['toggleImageLock', 'Verrouiller l’image', true],
        ['image-front', 'Premier plan', true],
        ['image-forward', 'En avant', true],
        ['image-backward', 'En arrière', false],
        ['image-back', 'Arrière-plan', false],
      ])
    })

    it('says « Déverrouiller » for a locked image, and greys all five with no image selected', () => {
      const locked = menus({ imageMode: true, image: { locked: true, moves: MOVES } })[1]?.entries
      const none = menus({ imageMode: true, image: null })[1]?.entries
      const lock = locked?.find(
        (entry) => entry.kind === 'command' && entry.id === 'toggleImageLock'
      )

      expect(lock?.kind === 'command' ? lock.label : null).toBe('Déverrouiller l’image')
      expect(none?.slice(-5).every((entry) => entry.kind === 'command' && !entry.enabled)).toBe(
        true
      )
    })

    it('runs the gesture of the move chosen', () => {
      const to = gestures()
      const edit = menus({ imageMode: true, image: { locked: false, moves: MOVES } }, to)[1]
        ?.entries
      const front = edit?.find((entry) => entry.kind === 'command' && entry.id === 'image-front')
      if (front?.kind === 'command') front.onChoose()

      expect(to.onArrangeImage).toHaveBeenCalledWith('front')
    })
  })

  // CARTO-535's table: on the start screen, a new map and Open… alone.
  describe('with no map open (CARTO-536)', () => {
    it('offers « Nouvelle carte… » and « Ouvrir… », and greys the rest of Fichier', () => {
      const file = menus({ mapOpen: false })[0]?.entries.flatMap((entry) =>
        entry.kind === 'command' ? [[entry.id, entry.enabled]] : []
      )

      expect(file).toEqual([
        ['newMap', true],
        ['open', true],
        ['closeMap', false],
        ['save', false],
        ['saveAs', false],
        ['saveCopy', false],
        ['bakeTexture', false],
        ['openImage', false],
        ['keepAutosaveCopies', true],
      ])
    })

    it('greys Édition whole, even with something to undo or to paste', () => {
      const edit = menus({
        mapOpen: false,
        undoLabel: 'Créer France',
        paste: { label: 'Coller', enabled: true },
      })[1]

      // CARTO-555: the menu itself greyed, its commands left as they are, never seen while it is shut.
      expect(edit?.enabled).toBe(false)
    })
  })

  describe('variants', () => {
    it('names undo and redo after the steps they would take back or apply', () => {
      const all = menus({ undoLabel: 'Créer France', redoLabel: 'Déplacer 3 ancres' })

      expect([find(all, 'undo').label, find(all, 'redo').label]).toEqual([
        'Annuler Créer France',
        'Rétablir Déplacer 3 ancres',
      ])
    })

    it('runs the gesture a command is chosen for', () => {
      const to = gestures()
      find(menus({ canCopy: true }, to), 'copy').onChoose()

      expect(to.onCopy).toHaveBeenCalledOnce()
    })

    // The dev, 2026-11-05: one paste, named after what the clipboard holds (`ui/utils/pasteCommand`).
    it('shows the one paste as the state names it, under ⌘V, and pastes through the gesture', () => {
      const to = gestures()
      const paste = find(
        menus({ paste: { label: 'Coller la fiche de Venise sur Venise…', enabled: true } }, to),
        'paste'
      )
      paste.onChoose()

      expect([paste.label, paste.enabled, paste.keys?.shown]).toEqual([
        'Coller la fiche de Venise sur Venise…',
        true,
        '⌘V',
      ])
      expect(to.onPaste).toHaveBeenCalledOnce()
    })

    it('offers « Copier la fiche » under ⇧⌘C for the polity selected', () => {
      const to = gestures()
      const copy = find(menus({ selected: 'Republic of Venice' }, to), 'copySheet')
      copy.onChoose()

      expect([copy.label, copy.enabled, copy.keys?.shown]).toEqual(['Copier la fiche', true, '⇧⌘C'])
      expect(to.onCopySheet).toHaveBeenCalledOnce()
    })
  })

  describe('managed errors', () => {
    it('greys undo and redo with nothing to undo or redo, named by the bare verb', () => {
      const all = menus()

      expect(
        [find(all, 'undo'), find(all, 'redo')].map((each) => [each.label, each.enabled])
      ).toEqual([
        ['Annuler', false],
        ['Rétablir', false],
      ])
    })

    it('greys Copier with nothing selected', () => {
      expect(find(menus(), 'copy').enabled).toBe(false)
    })

    it('greys « Copier la fiche » with no polity selected', () => {
      expect(find(menus(), 'copySheet').enabled).toBe(false)
    })

    // open-outlines.md, the dev, 2026-11-05: ‹cmd+A›, its scope the polity selected, named in the menu.
    it('offers « Tout sélectionner » with the polity selected named, under ⌘A', () => {
      const to = gestures()
      const all = find(menus({ selected: 'Republic of Venice' }, to), 'selectAll')
      all.onChoose()

      expect([all.enabled, all.label, all.keys?.shown]).toEqual([
        true,
        'Tout sélectionner : Republic of Venice',
        '⌘A',
      ])
      expect(to.onSelectAll).toHaveBeenCalledOnce()
    })

    it('greys « Tout sélectionner » with no polity selected', () => {
      const all = find(menus({ selected: null }, gestures()), 'selectAll')

      expect([all.enabled, all.label]).toEqual([false, 'Tout sélectionner'])
    })

    it('no longer offers « Coller le tracé », struck by the dev', () => {
      expect(menus()[1]?.entries.some((entry) => entry.id === 'pasteOutline')).toBe(false)
    })

    it('greys the paste with an empty clipboard', () => {
      expect([find(menus(), 'paste').label, find(menus(), 'paste').enabled]).toEqual([
        'Coller',
        false,
      ])
    })
  })

  // L4: N/A — built from literals; the words are tested by their catalogue.

  describe('edge cases', () => {
    it('parts the history from the clipboard by a separator', () => {
      const kinds = menus()[1]?.entries.map((entry) => entry.kind)

      expect(kinds?.slice(0, 4)).toEqual(['command', 'command', 'separator', 'command'])
    })
  })
})
