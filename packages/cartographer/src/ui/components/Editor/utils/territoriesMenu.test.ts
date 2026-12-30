import { describe, expect, it, vi } from 'vitest'

import { createTranslator } from '@europe-historical-atlas/core/i18n/catalogue'

import { shortcutText } from '../../../../i18n/commandKeys'
import { ACTION_MESSAGES } from '../../../i18n/actions'

import { territoriesMenu } from './territoriesMenu'

import type { TerritoriesMenuState } from '../editorMenusProps'

const WORDS = {
  action: createTranslator(ACTION_MESSAGES, 'fr'),
  shortcut: (command: Parameters<typeof shortcutText>[0]) => shortcutText(command, 'mac', 'fr'),
}

/** France in the middle of the stack. */
const MOVES = { front: true, forward: true, backward: true, back: true }

/** What the menu reads, as a case changes it. */
interface Case extends Partial<TerritoriesMenuState> {
  /** The territory selected. */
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
  const territories = {
    onNew: vi.fn(),
    onEdit: vi.fn(),
    onSync: vi.fn(),
    onCopy: vi.fn(),
    onCopySheet: vi.fn(),
    onPaste: vi.fn(),
    onArrange: vi.fn(),
    onDelete: vi.fn(),
  }
  const onImportTerritories = vi.fn()
  const { entries } = territoriesMenu(
    {
      selected,
      paste: { label: 'Coller', enabled: pastes },
      territories: { moves: selected === null ? null : MOVES, chosen: 0, canSync: true, ...over },
    },
    { territories, onImportTerritories },
    WORDS
  )
  const commands = entries.flatMap((entry) => (entry.kind === 'command' ? [entry] : []))
  return {
    entries,
    territories,
    onImportTerritories,
    enabled: commands.filter((each) => each.enabled).map(({ id }) => id),
    find: (id: string) => {
      const found = commands.find((each) => each.id === id)
      if (found === undefined) throw new Error(`no command ${id}`)
      return found
    },
  }
}

describe('territoriesMenu', () => {
  describe('happy path', () => {
    it('lists everything done to a territory, by theme, with its keys', () => {
      const lines = open().entries.map((entry) =>
        entry.kind === 'command' ? [entry.label, entry.keys?.shown ?? null] : entry.kind
      )
      expect(lines).toEqual([
        ['Nouveau territoire', null],
        ['Importer des territoires…', null],
        'separator',
        ['Propriétés…', null],
        ['Synchroniser avec le CMS…', null],
        'separator',
        ['Copier le territoire', '⌘C'],
        ['Copier la fiche', '⇧⌘C'],
        ['Coller', '⌘V'],
        'separator',
        ['Premier plan', '⇧⌘↑'],
        ['En avant', '⌘↑'],
        ['En arrière', '⌘↓'],
        ['Arrière-plan', '⇧⌘↓'],
        'separator',
        ['Supprimer le territoire', null],
      ])
    })
  })

  describe('variants', () => {
    it('runs the gesture of each command', () => {
      const menu = open({ pastes: true })
      const runs = [
        ['newTerritory', menu.territories.onNew],
        ['importTerritories', menu.onImportTerritories],
        ['editTerritory', menu.territories.onEdit],
        ['syncTerritory', menu.territories.onSync],
        ['copyTerritory', menu.territories.onCopy],
        ['copyTerritorySheet', menu.territories.onCopySheet],
        ['pasteTerritory', menu.territories.onPaste],
        ['deleteTerritory', menu.territories.onDelete],
      ] as const
      for (const [id, gesture] of runs) {
        menu.find(id).onChoose()
        expect(gesture, id).toHaveBeenCalledOnce()
      }
      menu.find('territory-backward').onChoose()
      expect(menu.territories.onArrange).toHaveBeenCalledWith('backward')
    })

    it('greys a move that would change nothing', () => {
      const menu = open({ moves: { ...MOVES, front: false, forward: false } })
      expect(menu.enabled).toContain('territory-back')
      expect(menu.enabled).not.toContain('territory-front')
    })

    // s26: a choice of several is copied and deleted, the rest asks for one territory
    it('copies and deletes a choice of several, and says how many', () => {
      const menu = open({ selected: null, chosen: 3 })
      expect(menu.enabled).toEqual([
        'newTerritory',
        'importTerritories',
        'copyTerritory',
        'deleteTerritory',
      ])
      expect(menu.find('deleteTerritory').label).toBe('Supprimer les 3 territoires')
      expect(menu.find('copyTerritory').label).toBe('Copier')
    })
  })

  describe('managed errors', () => {
    it('greys what asks for a territory when none is selected', () => {
      expect(open({ selected: null }).enabled).toEqual(['newTerritory', 'importTerritories'])
    })

    it('greys the synchronisation online, where no CMS is reached', () => {
      expect(open({ canSync: false }).find('syncTerritory').enabled).toBe(false)
    })
  })

  // L4: N/A — a pure function of literals

  describe('edge cases', () => {
    it('pastes territories with none selected, as Édition does', () => {
      expect(open({ selected: null, pastes: true }).enabled).toContain('pasteTerritory')
    })

    it('counts a choice of one as the territory selected', () => {
      expect(open({ chosen: 1 }).enabled).toContain('editTerritory')
    })
  })
})
