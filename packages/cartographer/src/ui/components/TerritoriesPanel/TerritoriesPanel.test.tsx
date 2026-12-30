import { act, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { AUTOMATIC_PALETTE } from '@europe-historical-atlas/core/data/regionPalette'
import { cloneYearDocument } from '@europe-historical-atlas/core/data/yearDocument'

import { openEmptyYear } from '../../../state/openEmptyYear'
import { createCartographerStore } from '../../../state/store'
import { createTerritoryColourSource } from '../../../state/territoryColourSource'
import { UNFRAMED } from '../../../viewport/viewport'
import { renderInEnglish } from '../../testing/renderInEnglish'
import { CmsChannelContext } from '../../utils/cmsChannel'

import { TerritoryDialogs } from './internal/TerritoryDialogs'
import { TerritoriesPanel } from './TerritoriesPanel'

import type { TerritoriesPanelProps } from './TerritoriesPanel'
import type { CmsTerritoryPort } from '../../../persistence/cmsTerritory'
import type { CmsChannel } from '../../utils/cmsChannel'
import type { ReactNode } from 'react'

/** A Wikidata source that knows nothing — the form's panel stays quiet (CARTO-243). */
const NO_WIKIDATA = { read: () => Promise.resolve({ found: new Map(), unknown: [] }) }

/** One colour source for the mounts below, over the shipped palette. */
const COLOURS = createTerritoryColourSource(AUTOMATIC_PALETTE)

/**
 * The panel with the dialogues it asks for beside it, as the editor mounts them (CARTO-795).
 * @param props - the store and the result sink
 * @returns both
 */
function PanelAndDialogs(props: Pick<TerritoriesPanelProps, 'store' | 'onResult'>) {
  // Render
  return (
    <>
      <TerritoriesPanel {...props} colours={COLOURS} />
      <TerritoryDialogs {...props} wikidata={NO_WIKIDATA} />
    </>
  )
}

function mount() {
  const store = createCartographerStore({
    edition: { document: openEmptyYear(1100), clone: cloneYearDocument },
    viewport: { viewport: UNFRAMED },
  })
  const results: (string | null)[] = []
  renderInEnglish(
    <PanelAndDialogs
      store={store}
      onResult={(message) => {
        results.push(message)
      }}
    />
  )
  return { store, results, user: userEvent.setup() }
}

/** The dialogue element, open or not — the design system's Modal is a native `<dialog>`. */
const dialog = () => document.querySelector('dialog')

/**
 * Add a territory to the store's year, as the form does.
 * @param store - the store
 * @param id - its id
 * @param name - its name
 */
function create(store: ReturnType<typeof mount>['store'], id: string, name: string) {
  act(() => {
    store.getState().createTerritory(
      {
        id,
        name,
        rank: 'kingdom',
        status: null,
        suzerain: null,
        existsFrom: 987,
        existsTo: null,
        colour: null,
        wikidata: null,
      },
      { kind: 'create-territory', label: `create ${name}` }
    )
  })
}

/**
 * The panel on the author's machine, the CMS empty.
 * @returns the CMS's listing and the user
 */
function mountOffline() {
  const store = createCartographerStore({
    edition: { document: openEmptyYear(1100), clone: cloneYearDocument },
    viewport: { viewport: UNFRAMED },
  })
  const list = vi.fn<CmsTerritoryPort['list']>(() =>
    Promise.resolve({ kind: 'read', territories: [] })
  )
  const channel: CmsChannel = {
    mode: 'offline',
    sync: { read: vi.fn(), readAll: vi.fn(), write: vi.fn() },
    territories: { add: vi.fn(), list },
    pageOf: String,
    sessionLost: vi.fn(),
    report: vi.fn(),
  }
  renderInEnglish(<PanelAndDialogs store={store} onResult={vi.fn()} />, {
    wrapper: ({ children }: { children: ReactNode }) => (
      <CmsChannelContext value={channel}>{children}</CmsChannelContext>
    ),
  })
  return { list, user: userEvent.setup() }
}

/**
 * The English name to type for the CMS.
 * @returns its field
 */
const english = () => screen.getByLabelText<HTMLInputElement>('English name')

describe('TerritoriesPanel', () => {
  // The review of 2026-12-23: one dialogue served every new territory
  describe('a new territory and the CMS', () => {
    it('reads the CMS at each opening, never before, and forgets the English name typed', async () => {
      const { list, user } = mountOffline()
      expect(list).not.toHaveBeenCalled()
      await user.click(screen.getByRole('button', { name: 'New territory' }))
      expect(list).toHaveBeenCalledTimes(1)
      await user.type(english(), 'Thuringia')
      await user.click(screen.getByRole('button', { name: 'Cancel' }))
      await user.click(screen.getByRole('button', { name: 'New territory' }))
      expect(list).toHaveBeenCalledTimes(2)
      expect(english().value).toBe('')
    })
  })

  describe('happy path', () => {
    it('opens the form on [+ New territory]', async () => {
      const { user } = mount()
      expect(dialog()?.hasAttribute('open')).toBe(false)
      await user.click(screen.getByRole('button', { name: 'New territory' }))
      expect(dialog()?.hasAttribute('open')).toBe(true)
    })
  })

  describe('variants', () => {
    // The dialogue opens ready to type: the cursor in Name, not on the close cross that comes first.
    it('opens with the focus in Name', async () => {
      const { user } = mount()
      await user.click(screen.getByRole('button', { name: 'New territory' }))
      expect(document.activeElement).toBe(screen.getByLabelText('French name'))
    })

    it('closes it again on Cancel', async () => {
      const { user } = mount()
      await user.click(screen.getByRole('button', { name: 'New territory' }))
      await user.click(screen.getByRole('button', { name: 'Cancel' }))
      expect(dialog()?.hasAttribute('open')).toBe(false)
    })

    it('closes it once the territory is created', async () => {
      const { store, user } = mount()
      await user.click(screen.getByRole('button', { name: 'New territory' }))
      await user.type(screen.getByLabelText('French name'), 'France')
      await user.click(screen.getByRole('button', { name: 'OK' }))
      expect(dialog()?.hasAttribute('open')).toBe(false)
      expect(store.getState().document.territories).toHaveLength(1)
    })
  })

  // L3: N/A — the panel only opens and closes; refusals are the dialogue's, tested there.
  // L4: N/A — no input of its own.

  describe('edge cases', () => {
    it('names its region, so a screen reader can reach it', () => {
      mount()
      expect(screen.getByRole('region', { name: 'Territories' })).toBeTruthy()
    })
  })

  describe('the list', () => {
    it('says the year is empty while it holds no territory', () => {
      mount()
      expect(screen.getByText('No territory in this year yet.')).toBeDefined()
      expect(screen.getByText('Drawn at 1100')).toBeDefined()
    })

    // s02 — a territory created from the form "appears in {Territories} marked 'no territory'".
    it('lists a territory as soon as it is created, marked no territory', () => {
      const { store } = mount()
      create(store, 'fr', 'Reaume de France')
      const option = screen.getByRole('option', { name: /Reaume de France/ })
      expect(option.textContent).toContain('no outline')
      expect(option.textContent).toContain('kingdom')
      expect(option.textContent).toContain('987–')
    })

    it('sorts the territories by name, and counts them', () => {
      const { store } = mount()
      create(store, 'z', 'Zirids')
      create(store, 'a', 'Abbasids')
      expect(screen.getAllByRole('option').map((option) => option.textContent)).toEqual([
        expect.stringContaining('Abbasids'),
        expect.stringContaining('Zirids'),
      ])
      expect(document.querySelector('.territories__count')?.textContent).toBe('2')
    })

    // next.md, the dev's decision of 2026-10-08: choosing a territory in the list designates it.
    it('aims at the territory clicked, leaving the tool in hand', async () => {
      const { store, user } = mount()
      create(store, 'fr', 'Reaume de France')
      act(() => {
        store.getState().selectTool('edit')
      })
      await user.click(screen.getByRole('option', { name: /Reaume de France/ }))
      expect(store.getState().target).toBe('fr')
      expect(store.getState().tool).toBe('edit')
    })

    it('marks the territory aimed at as the selected option', () => {
      const { store } = mount()
      create(store, 'fr', 'Reaume de France')
      create(store, 'hr', 'Hungary')
      act(() => {
        store.getState().chooseTarget('fr')
      })
      expect(
        screen.getByRole('option', { name: /Reaume de France/ }).getAttribute('aria-selected')
      ).toBe('true')
      expect(screen.getByRole('option', { name: /Hungary/ }).getAttribute('aria-selected')).toBe(
        'false'
      )
    })

    it('aims with the keyboard: arrows move, Enter chooses', async () => {
      const { store, user } = mount()
      create(store, 'b', 'Bohemia')
      create(store, 'a', 'Aragon')
      screen.getByRole('listbox', { name: 'Territories' }).focus()
      await user.keyboard('{ArrowDown}{ArrowDown}{Enter}')
      expect(store.getState().target).toBe('b')
    })

    it('leaves the keys’ cursor where it is on ‹cmd+↓›, the stacking key', async () => {
      const { store, user } = mount()
      create(store, 'b', 'Bohemia')
      create(store, 'a', 'Aragon')
      screen.getByRole('listbox', { name: 'Territories' }).focus()
      await user.keyboard('{ArrowDown}{Meta>}{ArrowDown}{/Meta}{Enter}')
      expect(store.getState().target).toBe('a')
    })

    // QUAL-003: the keys' cursor follows a territory, not a position — a row sorted in above it does not
    // move Enter onto another territory.
    it('keeps the keys on the same territory when another is added above it', async () => {
      const { store, user } = mount()
      create(store, 'm', 'Moravia')
      screen.getByRole('listbox', { name: 'Territories' }).focus()
      await user.keyboard('{ArrowDown}')
      create(store, 'a', 'Aragon')
      screen.getByRole('listbox', { name: 'Territories' }).focus()
      await user.keyboard('{Enter}')
      expect(store.getState().target).toBe('m')
    })

    // The target is an id: undoing the territory's creation takes it out of the list and unmarks it.
    it('drops a territory from the list when its creation is undone', () => {
      const { store } = mount()
      create(store, 'fr', 'Reaume de France')
      act(() => {
        store.getState().undo()
      })
      expect(screen.queryByRole('option')).toBeNull()
    })
  })
})

/**
 * A territory with only an id and a name, owing nobody.
 * @param id - its id
 * @param name - its name
 * @returns the territory
 */
const territory = (id: string, name: string) => ({
  id,
  name,
  rank: null,
  status: null,
  suzerain: null,
  existsFrom: null,
  existsTo: null,
  colour: null,
  wikidata: null,
})

/** Two groups, France at the back and the Empire in front — the list shows the Empire first. */
function mountTwo() {
  const mounted = mount()
  act(() => {
    mounted.store
      .getState()
      .createTerritory(territory('fr', 'Reaume de France'), { kind: 'c', label: 'c' })
    mounted.store
      .getState()
      .createTerritory(territory('hre', 'Sacrum Imperium'), { kind: 'c', label: 'c' })
  })
  return mounted
}

const order = (store: ReturnType<typeof mount>['store']) =>
  store.getState().document.territories.map((held) => held.id)

/** The names of the rows of {Territories}, top to bottom — the front first. */
const rowNames = () =>
  screen
    .getAllByRole('option')
    .map((option) => option.querySelector('.territory-row__name')?.textContent)

describe('TerritoriesPanel — creating a territory next to the one selected (CARTO-242)', () => {
  describe('happy path', () => {
    it('creates the new territory just above the one selected', async () => {
      const { store, user } = mountTwo()
      act(() => {
        store.getState().chooseTarget('fr')
      })
      await user.click(screen.getByRole('button', { name: 'New territory' }))
      await user.type(open().getByLabelText('French name'), 'Bourgogne')
      await user.click(open().getByRole('button', { name: 'OK' }))
      expect(rowNames()).toEqual(['Sacrum Imperium', 'Bourgogne', 'Reaume de France'])
    })
  })

  describe('variants', () => {
    it('creates it at the top when nothing is selected, as before', async () => {
      const { user } = mountTwo()
      await user.click(screen.getByRole('button', { name: 'New territory' }))
      await user.type(open().getByLabelText('French name'), 'Bourgogne')
      await user.click(open().getByRole('button', { name: 'OK' }))
      expect(rowNames()).toEqual(['Bourgogne', 'Sacrum Imperium', 'Reaume de France'])
    })
  })

  // L3/L4: N/A — a target that no longer resolves is the same as none, tested in core (addTerritory).

  describe('edge cases', () => {
    it('gives the order back in one undo', async () => {
      const { store, user } = mountTwo()
      act(() => {
        store.getState().chooseTarget('fr')
      })
      await user.click(screen.getByRole('button', { name: 'New territory' }))
      await user.type(open().getByLabelText('French name'), 'Bourgogne')
      await user.click(open().getByRole('button', { name: 'OK' }))
      act(() => {
        store.getState().undo()
      })
      expect(rowNames()).toEqual(['Sacrum Imperium', 'Reaume de France'])
    })
  })
})

describe('TerritoriesPanel — the form opened from the map (CARTO-246)', () => {
  it("opens the form, filled, when the store is asked — as the map's double-click asks", () => {
    const { store } = mountTwo()
    act(() => {
      store.getState().openTerritoryForm('fr')
    })
    expect(valueOf(open().getByLabelText('French name'))).toBe('Reaume de France')
  })

  it('closes it in the store on Cancel', async () => {
    const { store, user } = mountTwo()
    act(() => {
      store.getState().openTerritoryForm('fr')
    })
    await user.click(open().getByRole('button', { name: 'Cancel' }))
    expect(store.getState().territoryForm).toBeNull()
  })

  it('forgets the form of a territory an undo took away, so a redo does not reopen it', () => {
    // Review ARCH-102.
    const { store } = mountTwo()
    act(() => {
      store.getState().openTerritoryForm('hre')
    })
    act(() => {
      store.getState().undo()
    })
    expect(store.getState().territoryForm).toBeNull()
    act(() => {
      store.getState().redo()
    })
    expect(document.querySelector('dialog[open]')).toBeNull()
  })

  it('opens nothing for a territory the year no longer holds', () => {
    const { store } = mountTwo()
    act(() => {
      store.getState().openTerritoryForm('gone')
    })
    expect(document.querySelector('dialog[open]')).toBeNull()
  })
})

describe('TerritoriesPanel — the stacking menu (s16)', () => {
  describe('happy path', () => {
    // s16 — "When I right-click … and choose [Bring to Front] / Then France is painted over the Empire".
    it('brings France to the front from its row’s menu, as one named step', async () => {
      const { store, results, user } = mountTwo()
      await user.pointer({ keys: '[MouseRight]', target: screen.getByText('Reaume de France') })
      await user.click(screen.getByRole('option', { name: 'Bring to Front' }))
      expect(order(store)).toEqual(['hre', 'fr'])
      expect(store.getState().undoLabel).toBe('bring to front — Reaume de France')
      // A11Y-003: the focus goes back to the list, so the move is said in the result zone.
      expect(results).toEqual(['Bring to Front — Reaume de France'])
      expect(screen.queryByRole('listbox', { name: 'Actions for Reaume de France' })).toBeNull()
    })
  })

  describe('variants', () => {
    // s16 — "a command that would change nothing is disabled".
    it('disables the moves that would change nothing', async () => {
      const { user } = mountTwo()
      await user.pointer({ keys: '[MouseRight]', target: screen.getByText('Sacrum Imperium') })
      const disabled = screen
        .getAllByRole('option')
        .filter((option) => option.getAttribute('aria-disabled') === 'true')
        .map((option) => option.querySelector('.territory-stack-menu__label')?.textContent)
      // The paste is greyed too: the clipboard holds nothing (CARTO-345).
      // Online here: the CMS is not reached from the chrome
      expect(disabled).toEqual([
        'Synchronize with the CMS…',
        'Paste',
        'Bring to Front',
        'Bring Forward',
      ])
    })

    // The tree's depth on each row, for the separators (s16).
    it('gives each row its depth in the tree', () => {
      const { store } = mountTwo()
      act(() => {
        store
          .getState()
          .createTerritory(
            { ...territory('normandy', 'Normandie'), suzerain: 'fr' },
            { kind: 'c', label: 'c' }
          )
      })
      const levels = screen
        .getAllByRole('option')
        .map((option) => [
          option.querySelector('.territory-row__name')?.textContent,
          option.getAttribute('data-depth'),
        ])
      expect(levels).toEqual([
        ['Sacrum Imperium', '0'],
        ['Reaume de France', '0'],
        ['Normandie', '1'],
      ])
      // A11Y-002: the hierarchy is in the row's text for assistive tech, hidden from the eye.
      expect(
        screen.getByRole('option', { name: /Normandie, vassal of Reaume de France/ })
      ).toBeDefined()
    })

    it('opens the target’s menu with shift+F10, and focuses it', async () => {
      const { store, user } = mountTwo()
      act(() => {
        store.getState().chooseTarget('fr')
      })
      screen.getByRole('listbox', { name: 'Territories' }).focus()
      await user.keyboard('{Shift>}{F10}{/Shift}')
      const menu = screen.getByRole('listbox', { name: 'Actions for Reaume de France' })
      expect(document.activeElement).toBe(menu)
    })
  })

  describe('managed errors', () => {
    it('opens the target’s menu with the menu key too', async () => {
      const { store, user } = mountTwo()
      act(() => {
        store.getState().chooseTarget('hre')
      })
      screen.getByRole('listbox', { name: 'Territories' }).focus()
      await user.keyboard('{ContextMenu}')
      expect(screen.getByRole('listbox', { name: 'Actions for Sacrum Imperium' })).toBeDefined()
    })

    it('closes on escape, the order unchanged, the focus back on the list', async () => {
      const { store, user } = mountTwo()
      await user.pointer({ keys: '[MouseRight]', target: screen.getByText('Reaume de France') })
      await user.keyboard('{Escape}')
      expect(screen.queryByRole('listbox', { name: 'Actions for Reaume de France' })).toBeNull()
      expect(order(store)).toEqual(['fr', 'hre'])
      expect(document.activeElement).toBe(screen.getByRole('listbox', { name: 'Territories' }))
    })

    it('closes when Tab takes the focus out of it', async () => {
      const { user } = mountTwo()
      await user.pointer({ keys: '[MouseRight]', target: screen.getByText('Reaume de France') })
      await user.tab()
      expect(screen.queryByRole('listbox', { name: 'Actions for Reaume de France' })).toBeNull()
    })

    it('closes on a press outside it', async () => {
      const { user } = mountTwo()
      await user.pointer({ keys: '[MouseRight]', target: screen.getByText('Reaume de France') })
      await user.click(document.body)
      expect(screen.queryByRole('listbox', { name: 'Actions for Reaume de France' })).toBeNull()
    })
  })

  describe('unmanaged errors', () => {
    // An undo can take the territory away while its menu is open: nothing to arrange, and said.
    it('shows no menu for a territory an undo took away, and says so', async () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
      const { store, user } = mountTwo()
      await user.pointer({ keys: '[MouseRight]', target: screen.getByText('Sacrum Imperium') })
      act(() => {
        store.getState().undo()
      })
      expect(screen.queryByRole('listbox', { name: 'Actions for Sacrum Imperium' })).toBeNull()
      expect(warn).toHaveBeenCalledTimes(1)
      expect(warn).toHaveBeenCalledWith(expect.stringContaining('"hre" is gone'))
      expect(document.activeElement).toBe(screen.getByRole('listbox', { name: 'Territories' }))
      // A redo brings the Empire back; its menu does not reopen by itself (ARCH-002).
      act(() => {
        store.getState().redo()
      })
      expect(screen.queryByRole('listbox', { name: 'Actions for Sacrum Imperium' })).toBeNull()
      warn.mockRestore()
    })
  })

  describe('edge cases', () => {
    it('warns, and opens nothing, with shift+F10 and no row to arrange', async () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
      const { user } = mountTwo()
      screen.getByRole('listbox', { name: 'Territories' }).focus()
      await user.keyboard('{Shift>}{F10}{/Shift}')
      expect(screen.queryAllByRole('listbox')).toHaveLength(1)
      expect(warn).toHaveBeenCalledWith(expect.stringContaining('no territory to arrange'))
      warn.mockRestore()
    })
  })
})

/** The open dialogue — the creation one is mounted too, closed. */
const open = () => {
  const dialogue = document.querySelector<HTMLElement>('dialog[open]')
  if (dialogue === null) throw new Error('no open dialogue')
  return within(dialogue)
}

/**
 * A field's current value.
 * @param field - the field
 * @returns its value
 */
/** A box of the open form, by its label. */
const boxOf = (label: string): HTMLInputElement => open().getByLabelText<HTMLInputElement>(label)

/** Whether each of the form's two name boxes is greyed: « Show the name », then the short name's. */
const nameBoxesGreyed = (): boolean[] =>
  ['Show the name', 'Always the short name on the map'].map((label) => boxOf(label).disabled)

const valueOf = (field: HTMLElement): string =>
  field instanceof HTMLInputElement ? field.value : 'not an input'

/** France and its vassal Normandy, France aimed at. */
function mountGroup() {
  const mounted = mount()
  const base = {
    rank: null,
    status: null,
    existsFrom: null,
    existsTo: null,
    colour: null,
    wikidata: null,
  }
  act(() => {
    const { createTerritory, chooseTarget } = mounted.store.getState()
    createTerritory(
      { ...base, id: 'fr', name: 'Reaume de France', suzerain: null },
      { kind: 'c', label: 'c' }
    )
    createTerritory(
      { ...base, id: 'nd', name: 'Normandie', suzerain: 'fr' },
      { kind: 'c', label: 'c' }
    )
    chooseTarget('fr')
  })
  return mounted
}

describe('TerritoriesPanel — editing a territory (s07)', () => {
  describe('happy path', () => {
    // s07 — "reopen a territory's form and change it … When I validate / Then the change lands".
    it('opens the form filled on a double-click, and OK changes the territory as one step', async () => {
      const { store, user } = mountGroup()
      await user.dblClick(screen.getByText('Reaume de France'))
      const name = open().getByLabelText('French name')
      expect(valueOf(name)).toBe('Reaume de France')
      await user.clear(name)
      await user.type(name, 'Royaume de France')
      await user.click(open().getByRole('button', { name: 'OK' }))
      expect(store.getState().document.territories[0]?.name).toBe('Royaume de France')
      expect(store.getState().undoLabel).toBe('edit Royaume de France')
      expect(store.getState().target).toBe('fr')
    })
  })

  describe('variants', () => {
    it('opens the same form from the row’s menu', async () => {
      const { user } = mountGroup()
      await user.pointer({ keys: '[MouseRight]', target: screen.getByText('Normandie') })
      await user.click(screen.getByRole('option', { name: 'Edit properties…' }))
      expect(valueOf(open().getByLabelText('French name'))).toBe('Normandie')
    })

    // The wiring of the suzerain list: France's own vassal is not offered to it (review QUAL-002).
    it('offers France no suzerain among its own vassals', async () => {
      const { user } = mountGroup()
      await user.dblClick(screen.getByText('Reaume de France'))
      await user.type(open().getByRole('combobox', { name: 'Suzerain' }), 'norm')
      expect(await screen.findByText('No territory of the map matches')).toBeTruthy()
    })

    it('moves Normandie out of France’s group when its suzerain is cleared', async () => {
      const { store, user } = mountGroup()
      await user.dblClick(screen.getByText('Normandie'))
      await user.click(open().getByRole('button', { name: 'Remove the suzerain Reaume de France' }))
      await user.click(open().getByRole('button', { name: 'OK' }))
      expect(store.getState().document.territories[1]?.suzerain).toBeNull()
    })

    // A11Y-001: the dialogue is unmounted rather than closed, so the focus is handed back by hand.
    it('gives the focus back to the list when the dialogue closes', async () => {
      const { user } = mountGroup()
      await user.dblClick(screen.getByText('Reaume de France'))
      // A browser gives the focus to nothing behind an open dialogue, which jsdom does not know (seen 2026-12-29).
      const list = screen.getByRole('listbox', { name: 'Territories', hidden: true })
      let openThen: Element | null | undefined
      list.addEventListener('focus', () => {
        openThen = document.querySelector('dialog[open]')
      })
      await user.click(open().getByRole('button', { name: 'Cancel' }))
      expect(document.activeElement).toBe(list)
      expect(openThen).toBeNull()
    })

    // The dev, 2026-10-29: « quand je sélectionne un item dans la liste […] si j'appuie sur la touche entrée, il faut que
    // ça ouvre la modale ».
    it('opens the form of the territory clicked in the list when ‹enter› is pressed', async () => {
      const { user } = mountGroup()
      await user.click(screen.getByText('Normandie'))
      await user.keyboard('{Enter}')
      expect(valueOf(open().getByLabelText('French name'))).toBe('Normandie')
    })

    it('chooses a territory with the arrows and ‹enter›, then opens it with a second ‹enter›', async () => {
      const { store, user } = mountGroup()
      screen.getByRole('listbox', { name: 'Territories' }).focus()
      await user.keyboard('{ArrowDown}{ArrowDown}{Enter}')
      expect(document.querySelector('dialog[open]')).toBeNull()
      const chosen = store.getState().target
      await user.keyboard('{Enter}')
      expect(valueOf(open().getByLabelText('French name'))).toBe(
        store.getState().document.territories.find(({ id }) => id === chosen)?.name
      )
    })

    // CARTO-307: left empty, the short name shows greyed what the atlas writes — the name without its title.
    it('suggests the name without its title, and keeps the short name typed', async () => {
      const { store, user } = mountGroup()
      await user.dblClick(screen.getByText('Reaume de France'))
      const name = open().getByLabelText('French name')
      await user.clear(name)
      await user.type(name, 'Kingdom of France')
      const short = open().getByLabelText('French short name')
      expect(short.getAttribute('placeholder')).toBe('France')
      await user.type(short, 'France')
      await user.click(open().getByRole('button', { name: 'OK' }))
      expect(store.getState().document.territories[0]?.shortName).toBe('France')
    })

    // CARTO-843: the CMS's page has the first ones in this order, under these words (Territories.test.ts)
    it('shows the fields of the territory’s record first, the map’s own display in a block apart', async () => {
      const { store, user } = mountGroup()
      await user.dblClick(screen.getByText('Reaume de France'))
      const text = document.querySelector('dialog[open] form')?.textContent ?? ''
      const heads = [
        'French name',
        'French short name',
        'English name',
        'English short name',
        'Rank',
        'Exists from',
        'Exists to',
        'Wikidata id',
        'Suzerain',
        'Colour',
        'Display on the map',
        'Status',
        'CMS territory',
      ].map((label) => text.indexOf(label))
      expect(heads).not.toContain(-1)
      expect(heads).toEqual([...heads].sort((a, b) => a - b))
      const block = within(open().getByRole('group', { name: 'Display on the map' }))
      for (const box of ['Show the name', 'Always the short name on the map'])
        expect(block.getByRole('checkbox', { name: box })).toBeTruthy()
      expect(block.getByRole('button', { name: 'Style on the map' })).toBeTruthy()
      await user.type(open().getByLabelText('English name'), 'Kingdom of France')
      expect(open().getByLabelText('English short name').getAttribute('placeholder')).toBe('France')
      await user.click(open().getByRole('button', { name: 'OK' }))
      expect(store.getState().document.territories[0]?.nameEn).toBe('Kingdom of France')
    })

    // CARTO-836: ticked, the box takes more titles off — the form shows what the atlas will write.
    it('suggests a shorter name once the short name is forced', async () => {
      const { user } = mountGroup()
      await user.dblClick(screen.getByText('Reaume de France'))
      const name = open().getByLabelText('French name')
      await user.clear(name)
      await user.type(name, "Sandjak d'Ohrid")
      const short = open().getByLabelText('French short name')
      expect(short.getAttribute('placeholder')).toBe("Sandjak d'Ohrid")
      await user.click(open().getByRole('checkbox', { name: 'Always the short name on the map' }))
      expect(short.getAttribute('placeholder')).toBe('Ohrid')
    })

    // CARTO-841: the style goes through the form's own rule — a people known by its name has no colour
    it('writes the style chosen, and no colour for a people known by its name alone', async () => {
      const { store, user } = mountGroup()
      await user.dblClick(screen.getByText('Reaume de France'))
      const { rank } = store.getState().document.territories[0] ?? {}
      await user.click(open().getByRole('button', { name: 'Style on the map' }))
      await user.click(screen.getByRole('option', { name: 'people, its name alone' }))
      await user.click(open().getByRole('button', { name: 'OK' }))
      expect(store.getState().document.territories[0]).toMatchObject({
        rank,
        style: 'name',
        colour: 'none',
      })
    })

    // CARTO-307: cleared, the short name leaves the registry — absent, so the atlas writes the name without its title.
    it('takes a short name off the territory when the field is cleared', async () => {
      const { store, user } = mountGroup()
      act(() => {
        const france = store.getState().document.territories[0]
        if (france === undefined) throw new Error('no outline')
        store
          .getState()
          .editTerritory({ ...france, shortName: 'France' }, { kind: 'c', label: 'c' })
      })
      await user.dblClick(screen.getByText('Reaume de France'))
      const short = open().getByLabelText('French short name')
      expect(valueOf(short)).toBe('France')
      await user.clear(short)
      await user.click(open().getByRole('button', { name: 'OK' }))
      expect('shortName' in (store.getState().document.territories[0] ?? {})).toBe(false)
    })

    // The dev, 2026-10-29: « je veux pouvoir, dans certains cas, forcer le nom court ».
    it('forces the short name with the box under it, and takes it off when unticked', async () => {
      const { store, user } = mountGroup()
      await user.dblClick(screen.getByText('Reaume de France'))
      await user.click(open().getByLabelText('Always the short name on the map'))
      await user.click(open().getByRole('button', { name: 'OK' }))
      expect(store.getState().document.territories[0]?.forceShortName).toBe(true)
      await user.dblClick(screen.getByText('Reaume de France'))
      await user.click(open().getByLabelText('Always the short name on the map'))
      await user.click(open().getByRole('button', { name: 'OK' }))
      expect('forceShortName' in (store.getState().document.territories[0] ?? {})).toBe(false)
    })

    // CARTO-588 — the box from the second rank of homage down; untouched, the file carries nothing.
    it('shows a vassal of a vassal in the atlas with its box, and writes nothing while untouched', async () => {
      const { store, user } = mountGroup()
      act(() => {
        store.getState().createTerritory(
          {
            id: 'bz',
            name: 'Bretagne',
            suzerain: 'nd',
            rank: null,
            status: null,
            existsFrom: null,
            existsTo: null,
            colour: null,
            wikidata: null,
          },
          { kind: 'c', label: 'c' }
        )
      })
      const brittany = () => store.getState().document.territories.find(({ id }) => id === 'bz')
      await user.dblClick(screen.getByText('Bretagne'))
      const box = open().getByLabelText('Show in the atlas')
      expect((box as HTMLInputElement).checked).toBe(false)
      await user.click(open().getByRole('button', { name: 'OK' }))
      expect('showInAtlas' in (brittany() ?? {})).toBe(false)
      await user.dblClick(screen.getByText('Bretagne'))
      await user.click(open().getByLabelText('Show in the atlas'))
      await user.click(open().getByRole('button', { name: 'OK' }))
      expect(brittany()?.showInAtlas).toBe(true)
    })

    // The dev, 2026-11-29: a direct vassal has the box, ticked; a sovereign has none.
    it('offers the box, ticked, to a direct vassal, and none to a sovereign', async () => {
      const { user } = mountGroup()
      await user.dblClick(screen.getByText('Normandie'))
      const box = open().getByLabelText('Show in the atlas')
      expect((box as HTMLInputElement).checked).toBe(true)
      await user.click(open().getByRole('button', { name: 'Cancel' }))
      await user.dblClick(screen.getByText('Reaume de France'))
      expect(open().queryByLabelText('Show in the atlas')).toBeNull()
    })

    // CARTO-599 — « Afficher le nom »: ticked by default, written only once unticked, taken off when ticked again.
    it('hides a territory’s name with the box, and takes the field off when it is ticked again', async () => {
      const { store, user } = mountGroup()
      const france = () => store.getState().document.territories[0]
      await user.dblClick(screen.getByText('Reaume de France'))
      const box = open().getByLabelText('Show the name')
      expect((box as HTMLInputElement).checked).toBe(true)
      await user.click(box)
      await user.click(open().getByRole('button', { name: 'OK' }))
      expect(france()?.showName).toBe(false)
      await user.dblClick(screen.getByText('Reaume de France'))
      await user.click(open().getByLabelText('Show the name'))
      await user.click(open().getByRole('button', { name: 'OK' }))
      expect('showName' in (france() ?? {})).toBe(false)
    })

    // CARTO-599 — no name to shorten: the short name's box is greyed, and comes back as it was left.
    it('greys the short name’s box while the name is hidden, and gives it back ticked', async () => {
      const { user } = mountGroup()
      await user.dblClick(screen.getByText('Reaume de France'))
      const force = 'Always the short name on the map'
      await user.click(boxOf(force))
      await user.click(boxOf('Show the name'))
      expect([boxOf(force).disabled, boxOf(force).checked]).toEqual([true, true])
      await user.click(boxOf('Show the name'))
      expect([boxOf(force).disabled, boxOf(force).checked]).toEqual([false, true])
    })

    // CARTO-599 — the dev, 2026-11-29: no rule greys the name's boxes of a territory folded into its suzerain.
    it('leaves both name boxes free on a territory not shown in the atlas', async () => {
      const { user } = mountGroup()
      await user.dblClick(screen.getByText('Normandie'))
      expect(nameBoxesGreyed()).toEqual([false, false])
      await user.click(open().getByLabelText('Show in the atlas'))
      expect(nameBoxesGreyed()).toEqual([false, false])
    })

    // s07 — "the same territory, with the same id".
    it('shows the id but does not let it change', async () => {
      const { user } = mountGroup()
      await user.dblClick(screen.getByText('Reaume de France'))
      expect(open().getByLabelText('Id').hasAttribute('readonly')).toBe(true)
    })
  })

  describe('managed errors', () => {
    it('changes nothing on Cancel', async () => {
      const { store, user } = mountGroup()
      await user.dblClick(screen.getByText('Reaume de France'))
      await user.type(open().getByLabelText('French name'), ' bis')
      await user.click(open().getByRole('button', { name: 'Cancel' }))
      expect(store.getState().document.territories[0]?.name).toBe('Reaume de France')
      expect(store.getState().undoLabel).toBe('c')
    })
  })

  describe('unmanaged errors', () => {
    // An undo can take the territory away while its dialogue is open: then there is nothing to edit.
    it('closes the dialogue when an undo takes its territory away', async () => {
      const { store, user } = mountGroup()
      await user.dblClick(screen.getByText('Normandie'))
      act(() => {
        store.getState().undo()
      })
      expect(document.querySelector('dialog[open]')).toBeNull()
    })
  })

  // L5: the suzerain list without loops is suzerainChoices', tested in territoryDraft.test.ts.
})

/** France with Normandie holding from it, France aimed at — the trash's subject. */
function mountFranceAimed() {
  const mounted = mount()
  act(() => {
    const { createTerritory, chooseTarget } = mounted.store.getState()
    createTerritory(territory('fr', 'Reaume de France'), { kind: 'c', label: 'c' })
    createTerritory({ ...territory('no', 'Normandie'), suzerain: 'fr' }, { kind: 'c', label: 'c' })
    chooseTarget('fr')
  })
  return mounted
}

/** The confirmation, when it is open. */
const openDialog = () => document.querySelector<HTMLElement>('dialog[open]')

/** The confirmation, which the test expects open. */
function confirmation(): HTMLElement {
  const open = openDialog()
  if (open === null) throw new Error('no dialogue is open')
  return open
}

/** The bar's trash. */
const trash = () => screen.getByRole('button', { name: 'Delete territory' })

describe('TerritoriesPanel — the action bar (s07)', () => {
  describe('happy path', () => {
    it('asks before deleting the territory aimed at, then deletes it as one step and says so', async () => {
      const { store, results, user } = mountFranceAimed()
      await user.click(screen.getByRole('button', { name: 'Delete territory' }))
      expect(confirmation().textContent).toContain(
        'Delete Reaume de France? Its 1 vassal becomes sovereign.'
      )
      await user.click(within(confirmation()).getByRole('button', { name: 'Delete' }))
      expect(order(store)).toEqual(['no'])
      expect(store.getState().rows.at(-1)?.label).toBe('delete Reaume de France')
      expect(results.at(-1)).toBe(
        'deleted Reaume de France — 0 rings, 1 vassal now sovereign · ctrl+Z brings it back'
      )
      expect(openDialog()).toBeNull()
      // The trash is disabled by now: the focus goes to the list, not to the body.
      expect(document.activeElement).toBe(screen.getByRole('listbox', { name: 'Territories' }))
    })
  })

  describe('variants', () => {
    it('holds [+] and the trash at the foot, and nothing in the head', () => {
      mount()
      const bar = screen.getByRole('toolbar', { name: 'Territory actions' })
      expect(
        within(bar)
          .getAllByRole('button')
          .map((button) => button.getAttribute('aria-label'))
      ).toEqual(['New territory', 'Delete territory'])
      expect(document.querySelector('.panel__head button')).toBeNull()
    })

    it('disables the trash while no territory is aimed at, and says why', () => {
      mount()
      expect(trash().hasAttribute('disabled')).toBe(true)
      expect(trash().getAttribute('title')).toBe('Select a territory to delete')
    })

    it('enables the trash once a territory is aimed at, and disables it again when undo takes it', () => {
      const { store } = mountFranceAimed()
      expect(trash().hasAttribute('disabled')).toBe(false)
      act(() => {
        store.getState().undo()
        store.getState().undo()
      })
      expect(trash().hasAttribute('disabled')).toBe(true)
    })

    it('gives the territory and its vassal back on undo', async () => {
      const { store, user } = mountFranceAimed()
      await user.click(screen.getByRole('button', { name: 'Delete territory' }))
      await user.click(within(confirmation()).getByRole('button', { name: 'Delete' }))
      act(() => {
        store.getState().undo()
      })
      expect(order(store)).toEqual(['fr', 'no'])
      expect(store.getState().document.territories[1]?.suzerain).toBe('fr')
      expect(trash().hasAttribute('disabled')).toBe(false)
    })
  })

  describe('managed errors', () => {
    it('keeps the territory on Cancel, which holds the focus when the question opens', async () => {
      const { store, user } = mountFranceAimed()
      await user.click(screen.getByRole('button', { name: 'Delete territory' }))
      const cancel = within(confirmation()).getByRole('button', { name: 'Cancel' })
      expect(cancel.hasAttribute('autofocus')).toBe(true)
      await user.click(cancel)
      expect(order(store)).toEqual(['fr', 'no'])
      expect(openDialog()).toBeNull()
      expect(document.activeElement).toBe(screen.getByRole('listbox', { name: 'Territories' }))
    })
  })

  describe('unmanaged errors', () => {
    // An undo can take the territory away while the question is open: nothing is deleted, and it is said.
    it('deletes nothing when an undo took the territory away first, and says so', async () => {
      const error = vi.spyOn(console, 'error').mockImplementation(() => undefined)
      const { store, results, user } = mountFranceAimed()
      await user.click(screen.getByRole('button', { name: 'Delete territory' }))
      act(() => {
        store.getState().undo()
        store.getState().undo()
      })
      await user.click(within(confirmation()).getByRole('button', { name: 'Delete' }))
      expect(error).toHaveBeenCalledTimes(1)
      expect(results.at(-1)).toBe('nothing deleted: Reaume de France is no longer in the year')
      expect(store.getState().canRedo).toBe(true)
      error.mockRestore()
    })
  })

  // L5: the question's wording for no ring, no vassal, plurals — territoryDeletion.test.ts.
})

/** Brittany, Anjou and Maine, Blois a vassal of Anjou — s26's counties, nobody aimed at. */
function mountCounties() {
  const mounted = mount()
  act(() => {
    const { createTerritory } = mounted.store.getState()
    for (const [id, name] of [
      ['brittany', 'Duchy of Brittany'],
      ['anjou', 'County of Anjou'],
      ['maine', 'County of Maine'],
    ] as const)
      createTerritory(territory(id, name), { kind: 'c', label: 'c' })
    createTerritory(
      { ...territory('blois', 'County of Blois'), suzerain: 'anjou' },
      { kind: 'c', label: 'c' }
    )
  })
  return mounted
}

/** A row of {Territories}, by the start of its name. */
const row = (name: string) => screen.getByRole('option', { name: new RegExp(`^${name}`) })

/** The names of the rows marked as selected. */
const selectedNames = () =>
  screen
    .getAllByRole('option')
    .filter((option) => option.getAttribute('aria-selected') === 'true')
    .map((option) => option.querySelector('.territory-row__name')?.textContent)
    .sort()

/**
 * Click rows with a key held.
 * @param user - the user
 * @param key - the key, as user-event names it
 * @param names - the rows, by name
 */
async function clickWith(
  user: ReturnType<typeof userEvent.setup>,
  key: string,
  ...names: string[]
) {
  await user.keyboard(`{${key}>}`)
  for (const name of names) await user.click(row(name))
  await user.keyboard(`{/${key}}`)
}

describe('TerritoriesPanel — choosing several territories and deleting them (CARTO-769, s26)', () => {
  describe('happy path', () => {
    it('chooses two territories with ‹ctrl›, marks both, and leaves no target', async () => {
      const { store, user } = mountCounties()
      await user.click(row('Duchy of Brittany'))
      await clickWith(user, 'Control', 'County of Maine')

      expect(selectedNames()).toEqual(['County of Maine', 'Duchy of Brittany'])
      expect(store.getState().target).toBeNull()
      expect(
        screen.getByRole('listbox', { name: 'Territories' }).getAttribute('aria-multiselectable')
      ).toBe('true')
    })

    it('asks about the choice, deletes it as one step, says so, and undo gives it back', async () => {
      const { store, results, user } = mountCounties()
      await user.click(row('County of Anjou'))
      await clickWith(user, 'Meta', 'Duchy of Brittany')
      await user.click(trash())
      expect(
        within(confirmation()).getByRole('button', { name: 'Cancel' }).hasAttribute('autofocus')
      ).toBe(true)

      expect(confirmation().textContent).toContain(
        'Delete 2 territories: County of Anjou, Duchy of Brittany? 1 vassal becomes sovereign.'
      )
      await user.click(within(confirmation()).getByRole('button', { name: 'Delete' }))
      expect(order(store).sort()).toEqual(['blois', 'maine'])
      expect(store.getState().rows.at(-1)?.label).toBe('delete 2 territories')
      expect(results.at(-1)).toBe(
        'deleted 2 territories — 0 rings, 1 vassal now sovereign · ctrl+Z brings them back'
      )
      expect(trash().hasAttribute('disabled')).toBe(true)
      const blois = () => store.getState().document.territories.find((held) => held.id === 'blois')
      expect(blois()?.suzerain).toBeNull()

      act(() => {
        store.getState().undo()
      })
      expect(order(store).sort()).toEqual(['anjou', 'blois', 'brittany', 'maine'])
      expect(blois()?.suzerain).toBe('anjou')
    })
  })

  describe('variants', () => {
    it('chooses the range from the anchor with ‹shift›', async () => {
      const { user } = mountCounties()
      const names = screen
        .getAllByRole('option')
        .map((option) => option.querySelector('.territory-row__name')?.textContent ?? '')
      const [first, , third] = names
      await user.click(row(first ?? ''))
      await clickWith(user, 'Shift', third ?? '')

      expect(selectedNames()).toEqual([...names.slice(0, 3)].sort())
    })

    it('chooses one territory again, the target, at a plain click', async () => {
      const { store, user } = mountCounties()
      await user.click(row('Duchy of Brittany'))
      await clickWith(user, 'Control', 'County of Maine')
      await user.click(row('County of Anjou'))

      expect(selectedNames()).toEqual(['County of Anjou'])
      expect(store.getState().target).toBe('anjou')
    })
  })

  describe('managed errors', () => {
    it('drops from the choice a territory an undo takes out, the one left the target asked about', async () => {
      const { store, user } = mountCounties()
      await user.click(row('Duchy of Brittany'))
      await clickWith(user, 'Control', 'County of Maine')
      act(() => {
        store
          .getState()
          .deleteTerritory('maine', { kind: 'delete-territory', label: 'delete Maine' })
      })
      await user.click(trash())

      expect(store.getState().target).toBe('brittany')
      expect(confirmation().textContent).toContain('Delete Duchy of Brittany?')
    })

    it('refuses the deletion when a territory goes while the question is open, and says why', async () => {
      const error = vi.spyOn(console, 'error').mockImplementation(() => undefined)
      const { store, user } = mountCounties()
      await user.click(row('Duchy of Brittany'))
      await clickWith(user, 'Control', 'County of Maine')
      await user.click(trash())
      act(() => {
        store
          .getState()
          .deleteTerritory('maine', { kind: 'delete-territory', label: 'delete Maine' })
      })
      await user.click(within(confirmation()).getByRole('button', { name: 'Delete' }))

      expect(store.getState().error?.text).toBe(
        'You cannot delete these 2 territories: one of them is no longer in the year — an undo took it out after you chose it. Choose them again in the list.'
      )
      expect(error).toHaveBeenCalledWith(
        '[Cartographer] one of the territories chosen is no longer in the year (maine, brittany); nothing was deleted.'
      )
      expect(order(store)).toContain('brittany')
      error.mockRestore()
    })
  })

  // L4: N/A — the deletion's own refusals are the store's, tested in editionSlice.test.ts.

  describe('edge cases', () => {
    it('drops from the choice a territory the filter comes to hide', async () => {
      const { store, user } = mountCounties()
      await user.click(row('Duchy of Brittany'))
      await clickWith(user, 'Control', 'County of Maine', 'County of Anjou')
      await user.type(screen.getByLabelText('Filter the territories'), 'County')

      expect([...store.getState().choice].sort()).toEqual(['anjou', 'maine'])
    })
  })
})
