import { describe, expect, it, vi } from 'vitest'

import { createTranslator } from '@europe-historical-atlas/core/i18n/catalogue'

import { shortcutText } from '../../../../i18n/commandKeys'
import { ACTION_MESSAGES } from '../../../i18n/actions'

import { politiesMenu } from './politiesMenu'

import type { PolitiesMenuState } from '../editorMenusProps'

const WORDS = {
  action: createTranslator(ACTION_MESSAGES, 'fr'),
  shortcut: (command: Parameters<typeof shortcutText>[0]) => shortcutText(command, 'mac', 'fr'),
}

/** France in the middle of the stack. */
const MOVES = { front: true, forward: true, backward: true, back: true }

/** What the menu reads, as a case changes it. */
interface Case extends Partial<PolitiesMenuState> {
  /** The polity selected. */
  selected?: string | null
  /** Whether the paste can act. */
  pastes?: boolean
}

/**
 * The menu, France selected unless said, and its gestures.
 * @param over - what to change
 * @returns the lines, a command by its id, and the gestures
 */
function open({ selected = 'France', pastes = false, ...over }: Case = {}) {
  const polities = {
    onNew: vi.fn(),
    onEdit: vi.fn(),
    onSync: vi.fn(),
    onCopy: vi.fn(),
    onCopySheet: vi.fn(),
    onPaste: vi.fn(),
    onArrange: vi.fn(),
    onDelete: vi.fn(),
  }
  const onImportPolities = vi.fn()
  const { entries } = politiesMenu(
    {
      selected,
      paste: { label: 'Coller', enabled: pastes },
      polities: { moves: selected === null ? null : MOVES, chosen: 0, canSync: true, ...over },
    },
    { polities, onImportPolities },
    WORDS
  )
  const commands = entries.flatMap((entry) => (entry.kind === 'command' ? [entry] : []))
  return {
    entries,
    polities,
    onImportPolities,
    enabled: commands.filter((each) => each.enabled).map(({ id }) => id),
    find: (id: string) => {
      const found = commands.find((each) => each.id === id)
      if (found === undefined) throw new Error(`no command ${id}`)
      return found
    },
  }
}

describe('politiesMenu', () => {
  describe('happy path', () => {
    it('lists everything done to a polity, by theme, with its keys', () => {
      const lines = open().entries.map((entry) =>
        entry.kind === 'command' ? [entry.label, entry.keys?.shown ?? null] : entry.kind
      )
      expect(lines).toEqual([
        ['Nouvelle entité politique', null],
        ['Importer des pays…', null],
        'separator',
        ['Propriétés…', null],
        ['Synchroniser avec le CMS…', null],
        'separator',
        ['Copier l’entité', '⌘C'],
        ['Copier la fiche', '⇧⌘C'],
        ['Coller', '⌘V'],
        'separator',
        ['Premier plan', '⇧⌘↑'],
        ['En avant', '⌘↑'],
        ['En arrière', '⌘↓'],
        ['Arrière-plan', '⇧⌘↓'],
        'separator',
        ['Supprimer l’entité politique', null],
      ])
    })
  })

  describe('variants', () => {
    it('runs the gesture of each command', () => {
      const menu = open({ pastes: true })
      const runs = [
        ['newPolity', menu.polities.onNew],
        ['importPolities', menu.onImportPolities],
        ['editPolity', menu.polities.onEdit],
        ['syncPolity', menu.polities.onSync],
        ['copyPolity', menu.polities.onCopy],
        ['copyPolitySheet', menu.polities.onCopySheet],
        ['pastePolity', menu.polities.onPaste],
        ['deletePolity', menu.polities.onDelete],
      ] as const
      for (const [id, gesture] of runs) {
        menu.find(id).onChoose()
        expect(gesture, id).toHaveBeenCalledOnce()
      }
      menu.find('polity-backward').onChoose()
      expect(menu.polities.onArrange).toHaveBeenCalledWith('backward')
    })

    it('greys a move that would change nothing', () => {
      const menu = open({ moves: { ...MOVES, front: false, forward: false } })
      expect(menu.enabled).toContain('polity-back')
      expect(menu.enabled).not.toContain('polity-front')
    })

    // s26: a choice of several is copied and deleted, the rest asks for one polity
    it('copies and deletes a choice of several, and says how many', () => {
      const menu = open({ selected: null, chosen: 3 })
      expect(menu.enabled).toEqual(['newPolity', 'importPolities', 'copyPolity', 'deletePolity'])
      expect(menu.find('deletePolity').label).toBe('Supprimer les 3 entités politiques')
      expect(menu.find('copyPolity').label).toBe('Copier')
    })
  })

  describe('managed errors', () => {
    it('greys what asks for a polity when none is selected', () => {
      expect(open({ selected: null }).enabled).toEqual(['newPolity', 'importPolities'])
    })

    it('greys the synchronisation online, where no CMS is reached', () => {
      expect(open({ canSync: false }).find('syncPolity').enabled).toBe(false)
    })
  })

  // L4: N/A — a pure function of literals

  describe('edge cases', () => {
    it('pastes polities with none selected, as Édition does', () => {
      expect(open({ selected: null, pastes: true }).enabled).toContain('pastePolity')
    })

    it('counts a choice of one as the polity selected', () => {
      expect(open({ chosen: 1 }).enabled).toContain('editPolity')
    })
  })
})
