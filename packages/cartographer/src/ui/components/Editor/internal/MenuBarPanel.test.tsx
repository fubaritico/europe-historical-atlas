import { act, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { cloneYearDocument } from '@europe-historical-atlas/core/data/yearDocument'
import {
  copyPoints,
  copySheet,
  copyTerritories,
} from '@europe-historical-atlas/core/editor/clipboard'
import { sharedBorderDocument } from '@europe-historical-atlas/core/editor/documentFixtures'

import { createHistoryRelay } from '../../../../canvas/history/historyRelay'
import { summariseClipboard } from '../../../../state/clipboardSlice'
import { createCartographerStore } from '../../../../state/store'
import { UNFRAMED } from '../../../../viewport/viewport'
import { renderInEnglish } from '../../../testing/renderInEnglish'

import { MenuBarPanel } from './MenuBarPanel'

import type { ClipboardContent } from '@europe-historical-atlas/core/editor/clipboard'

/**
 * A store on the shared-border fixture — France and the Empire — nothing selected.
 * @returns the store
 */
function store() {
  return createCartographerStore({
    edition: { document: sharedBorderDocument(), clone: cloneYearDocument },
    viewport: { viewport: UNFRAMED },
  })
}

/**
 * The bound menu bar on a store, with what its gestures record.
 * @param shared - the store
 * @returns the user, the copy recorder and the history's answer
 */
function mount(shared = store(), held: ClipboardContent | null = null) {
  act(() => {
    shared.getState().setHeld(summariseClipboard(held))
  })
  const onCopy = vi.fn()
  const onPaste = vi.fn()
  const answered = vi.fn()
  const history = createHistoryRelay(vi.fn())
  history.register(answered)
  renderInEnglish(
    <MenuBarPanel
      store={shared}
      history={history}
      onResult={vi.fn()}
      onOpen={vi.fn()}
      onSave={vi.fn()}
      onSaveAs={vi.fn()}
      onSaveCopy={vi.fn()}
      onBakeTexture={vi.fn()}
      onOpenImage={vi.fn()}
      onImportTerritories={vi.fn()}
      onNewMap={vi.fn()}
      onCloseMap={vi.fn()}
      mapOpen
      onCopy={onCopy}
      onPaste={onPaste}
      onSelectAll={vi.fn()}
      onCopySheet={vi.fn()}
    />
  )
  return { user: userEvent.setup(), onCopy, onPaste, answered }
}

/**
 * Open Edit and read one of its commands.
 * @param user - the user
 * @param name - the command's accessible name, a pattern
 * @returns the command's element
 */
async function editCommand(user: ReturnType<typeof userEvent.setup>, name: RegExp) {
  await user.click(screen.getByRole('menuitem', { name: 'Edit' }))
  return screen.getByRole('menuitem', { name })
}

const titles = () =>
  ['File', 'Edit', 'Territories'].map((name) =>
    screen.getByRole('menuitem', { name }).getAttribute('aria-disabled')
  )

describe('MenuBarPanel', () => {
  describe('happy path', () => {
    // CARTO-600, the dev: « tant que c'est en train de s'ouvrir, tu peux pas utiliser les menus de la barre du haut »
    it('greys the menus whole while the map opens, and gives them back once it is settled', () => {
      const shared = store()
      act(() => {
        shared.getState().setMapOpening(true)
      })
      mount(shared)
      expect(titles()).toEqual(['true', 'true', 'true'])
      act(() => {
        shared.getState().setMapOpening(false)
      })
      expect(titles()).toEqual([null, null, null])
    })

    // The dev, 2026-11-05: one paste, named after what the clipboard holds and the territory selected.
    it('names the paste after a sheet held, short', async () => {
      const shared = store()
      act(() => {
        shared.getState().chooseTarget('fr-couronne')
      })
      const { user } = mount(shared, copySheet(sharedBorderDocument(), 'hre', '1100'))

      expect((await editCommand(user, /^Paste sheet/)).getAttribute('aria-disabled')).toBe('false')
    })

    it('copies through the gesture handed, once a territory is selected', async () => {
      const shared = store()
      act(() => {
        shared.getState().chooseTarget('fr-couronne')
      })
      const { user, onCopy } = mount(shared)
      await user.click(await editCommand(user, /^Copy(?! sheet)/))

      expect(onCopy).toHaveBeenCalledOnce()
    })

    // CARTO-769, s26: a choice of several has no target, and Copier copies it all the same.
    it('copies a choice of several territories, with no territory selected', async () => {
      const shared = store()
      act(() => {
        shared.getState().chooseTarget('fr-couronne')
        shared.getState().chooseWith('hre', 'toggle', ['fr-couronne', 'hre'])
      })
      const { user, onCopy } = mount(shared)
      await user.click(await editCommand(user, /^Copy(?! sheet)/))

      expect(onCopy).toHaveBeenCalledOnce()
    })

    it('pastes through the gesture handed when the clipboard holds territories', async () => {
      const copied = copyTerritories(sharedBorderDocument(), ['hre'], '1100-backup')
      if (copied === null) throw new Error('fixture: nothing copied')
      const { user, onPaste } = mount(store(), copied)
      await user.click(await editCommand(user, /^Paste territories/))

      expect(onPaste).toHaveBeenCalledOnce()
    })
  })

  describe('variants', () => {
    // The dev, 2026-11-28: the autosave copies on or off, from Fichier.
    it('ticks and unticks the autosave copies in the store from Fichier', async () => {
      const shared = store()
      const { user } = mount(shared)
      const toggle = async () => {
        await user.click(screen.getByRole('menuitem', { name: 'File' }))
        await user.click(
          screen.getByRole('menuitemcheckbox', { name: 'Keep a copy at each opening' })
        )
      }
      await toggle()
      expect(shared.getState().keepAutosaveCopies).toBe(true)
      await user.click(screen.getByRole('menuitem', { name: 'File' }))
      expect(
        screen
          .getByRole('menuitemcheckbox', { name: 'Keep a copy at each opening' })
          .getAttribute('aria-checked')
      ).toBe('true')
      await user.keyboard('{Escape}')
      await toggle()
      expect(shared.getState().keepAutosaveCopies).toBe(false)
    })

    it('lights Paste territories as soon as a copy is held, with no other change in the store', async () => {
      const shared = store()
      const copied = copyTerritories(sharedBorderDocument(), ['hre'], '1100')
      if (copied === null) throw new Error('fixture: nothing copied')
      const { user } = mount(shared)
      act(() => {
        shared.getState().setHeld(summariseClipboard(copied))
      })

      expect((await editCommand(user, /^Paste territories/)).getAttribute('aria-disabled')).toBe(
        'false'
      )
    })

    it('names the paste after points held, greyed with no territory to paste them onto', async () => {
      const stretch = copyPoints(sharedBorderDocument(), [1, 2], '1100', 'hre').copy
      if (stretch === null) throw new Error('fixture: no points')
      const { user } = mount(store(), stretch)

      expect((await editCommand(user, /^Paste points/)).getAttribute('aria-disabled')).toBe('true')
    })

    it('lets Copy act on two anchors selected, with no territory', async () => {
      const shared = store()
      act(() => {
        shared.getState().setSelectedAnchors([1, 2])
      })
      const { user } = mount(shared)

      expect((await editCommand(user, /^Copy(?! sheet)/)).getAttribute('aria-disabled')).toBe(
        'false'
      )
    })

    it('undoes through the canvas’s history, never the store straight', async () => {
      const shared = store()
      act(() => {
        shared.getState().commit({ kind: 'move-anchor', label: 'moved' })
      })
      const { user, answered } = mount(shared)
      await user.click(await editCommand(user, /^Undo/))

      expect(answered).toHaveBeenCalledWith('undo')
    })
  })

  describe('managed errors', () => {
    it('greys Copy with nothing selected', async () => {
      const { user } = mount()

      expect((await editCommand(user, /^Copy(?! sheet)/)).getAttribute('aria-disabled')).toBe(
        'true'
      )
    })

    it('greys Copy with one anchor selected, a point alone being no piece', async () => {
      const shared = store()
      act(() => {
        shared.getState().setSelectedAnchors([1])
      })
      const { user } = mount(shared)

      expect((await editCommand(user, /^Copy(?! sheet)/)).getAttribute('aria-disabled')).toBe(
        'true'
      )
    })
  })

  // L4: N/A — the store and the relay are real; nothing is fetched.

  describe('edge cases', () => {
    it('follows a renamed territory, the document being edited in place', async () => {
      const shared = store()
      act(() => {
        shared.getState().chooseTarget('hre')
      })
      const { user } = mount(shared, copySheet(sharedBorderDocument(), 'fr-couronne', '1100'))
      const territory = shared.getState().document.territories.find((each) => each.id === 'hre')
      act(() => {
        if (territory !== undefined)
          shared
            .getState()
            .editTerritory(
              { ...territory, name: 'Regnum Teutonicum' },
              { kind: 'edit-territory', label: 'rename' }
            )
      })

      expect((await editCommand(user, /^Select all/)).textContent).toContain('Regnum Teutonicum')
    })
  })
})

/**
 * Choose a command of the territories' menu, France selected.
 * @param name - the command
 * @param shared - the store
 * @returns the store
 */
async function choose(name: RegExp, shared = store()) {
  act(() => {
    shared.getState().chooseTarget('fr-couronne')
  })
  const { user, onCopy } = mount(shared)
  await user.click(screen.getByRole('menuitem', { name: 'Territories' }))
  await user.click(screen.getByRole('menuitem', { name }))
  return { shared, onCopy }
}

// CARTO-795: everything done to a territory, from the bar
describe('MenuBarPanel — the territories’ menu', () => {
  describe('happy path', () => {
    it('asks the store for each dialogue on the territory selected', async () => {
      const { shared } = await choose(/^(Edit )?[Pp]roperties/)
      expect(shared.getState().territoryForm).toBe('fr-couronne')
    })
  })

  describe('variants', () => {
    it('opens a new territory’s dialogue', async () => {
      const { shared } = await choose(/^New territory/)
      expect(shared.getState().newTerritory).toEqual({ open: true, opening: 1 })
    })

    it('asks to delete, never deletes at once', async () => {
      const { shared } = await choose(/^Delete territory/)
      expect(shared.getState().deletionAsked).toBe(1)
      expect(shared.getState().document.territories.some(({ id }) => id === 'fr-couronne')).toBe(
        true
      )
    })

    it('copies the territory whole, not the points selected', async () => {
      const shared = store()
      act(() => {
        shared.getState().setSelectedAnchors([0, 1])
      })
      const { onCopy } = await choose(/^Copy territory/, shared)
      expect(shared.getState().copyAsked).toEqual({ territory: 'fr-couronne', what: 'all' })
      expect(onCopy).not.toHaveBeenCalled()
    })

    it('moves it in the stack', async () => {
      const before = store()
      const order = before.getState().document.territories.map(({ id }) => id)
      const moves = order.indexOf('fr-couronne') === 0 ? /^Bring to Front/ : /^Send to Back/
      const { shared } = await choose(moves, before)
      expect(shared.getState().document.territories.map(({ id }) => id)).toEqual(
        [...order].reverse()
      )
    })
  })

  describe('edge cases', () => {
    it('is greyed whole while the images are edited: the territories are out of sight', () => {
      const shared = store()
      act(() => {
        shared.getState().setImageMode(true)
      })
      mount(shared)
      expect(titles()).toEqual([null, null, 'true'])
    })
  })
})
