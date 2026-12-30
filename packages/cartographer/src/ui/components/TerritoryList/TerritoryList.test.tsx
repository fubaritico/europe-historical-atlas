import { fireEvent, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { renderInEnglish } from '../../testing/renderInEnglish'

import { TerritoryList } from './TerritoryList'

import type { TerritoryListProps } from './TerritoryList'
import type { TerritoryRow } from '../../utils/territoryRows'

/**
 * The list with its filter's text held as the store holds it (CARTO-427), so typing in the filter filters.
 * @param props - the list's props, the filter's text left out
 * @returns the list
 */
function TypedTerritoryList(props: Omit<TerritoryListProps, 'search'>) {
  // State
  const search = useState('')

  // Render
  return <TerritoryList {...props} search={search} />
}

afterEach(() => {
  vi.unstubAllGlobals()
})

/** A row of the list. */
function row(id: string): TerritoryRow {
  return {
    id,
    name: id,
    rank: '',
    dates: '',
    colour: '#888888',
    hasGround: true,
    depth: 0,
    suzerainName: null,
    wikidata: null,
  }
}

const ROWS = Array.from({ length: 100 }, (_, index) => row(`p${String(index)}`))

/**
 * The list laid out as a browser would: 200 pixels high and scrolled to the top — jsdom lays nothing out — and its
 * `scrollTo` recorded. A row is 24 pixels high, by its place (`utils/rowWindow`).
 */
function laidOut(): ReturnType<typeof vi.fn> {
  const list = screen.getByRole('listbox')
  const scrollTo = vi.fn()
  Object.assign(list, { scrollTo })
  Object.defineProperty(list, 'clientHeight', { value: 200, configurable: true })
  Object.defineProperty(list, 'scrollTop', { value: 0, configurable: true, writable: true })
  return scrollTo
}

/** The system's reduced-motion setting. */
function motion(reduce: boolean): void {
  vi.stubGlobal('matchMedia', (query: string) => ({ matches: reduce, media: query }))
}

/** The list over the hundred rows, aimed at one. */
function list(targetId: string | null) {
  return (
    <TypedTerritoryList
      year={1100}
      rows={ROWS}
      targetId={targetId}
      onChoose={vi.fn()}
      onMenu={vi.fn()}
      onRestack={vi.fn()}
      onEdit={vi.fn()}
      choice={[]}
      onChooseWith={vi.fn()}
      onNarrow={vi.fn()}
    />
  )
}

describe('TerritoryList — the target brought into view (the dev, 2026-10-14)', () => {
  describe('happy path', () => {
    it('scrolls smoothly to centre the target’s row when it is out of view', () => {
      motion(false)
      const { rerender } = renderInEnglish(list(null))
      const scrollTo = laidOut()
      rerender(list('p50'))
      expect(scrollTo).toHaveBeenCalledWith({ top: 1112, behavior: 'smooth' })
    })
  })

  describe('variants', () => {
    it('scrolls at once when the system asks for less motion', () => {
      motion(true)
      const { rerender } = renderInEnglish(list(null))
      const scrollTo = laidOut()
      rerender(list('p50'))
      expect(scrollTo).toHaveBeenCalledWith({ top: 1112, behavior: 'auto' })
    })

    // A row clicked in the list is in view: it must not move under the pointer.
    it('leaves the list where it is when the target’s row is already in view', () => {
      motion(false)
      const { rerender } = renderInEnglish(list(null))
      const scrollTo = laidOut()
      rerender(list('p3'))
      expect(scrollTo).not.toHaveBeenCalled()
    })
  })

  // L3: N/A — nothing is refused.

  describe('unmanaged errors', () => {
    // A target an undo took away from the document has no row: nothing to bring into view.
    it('does nothing for a target that has no row', () => {
      motion(false)
      const { rerender } = renderInEnglish(list(null))
      const scrollTo = laidOut()
      rerender(list('gone'))
      expect(scrollTo).not.toHaveBeenCalled()
    })
  })

  describe('edge cases', () => {
    it('does not scroll when the target is cleared', () => {
      motion(false)
      const { rerender } = renderInEnglish(list('p3'))
      const scrollTo = laidOut()
      rerender(list(null))
      expect(scrollTo).not.toHaveBeenCalled()
    })
  })
})

// The dev, 2026-12-29: every panel docked or floated waited on the 787 rows of the map of 1500, built again each time.
describe('TerritoryList — only the rows in view are in the page', () => {
  describe('happy path', () => {
    it('draws the first rows of a hundred, each saying its place among them all, and a gap for the rest', () => {
      renderInEnglish(list(null))
      const options = screen.getAllByRole('option')
      // jsdom gives the list no height: the first row and the twenty beyond the view.
      expect(options).toHaveLength(21)
      expect(options[20]?.getAttribute('aria-posinset')).toBe('21')
      expect(options[20]?.getAttribute('aria-setsize')).toBe('100')
      const gap = screen.getByRole('listbox').lastElementChild as HTMLElement
      expect(gap.style.height).toBe(`${String(79 * 24)}px`)
    })
  })

  describe('variants', () => {
    it('scrolls to the last row reached by ‹end›, though it was not in the page', async () => {
      motion(false)
      const user = userEvent.setup()
      renderInEnglish(list(null))
      laidOut()
      const listbox = screen.getByRole('listbox')
      listbox.focus()
      await user.keyboard('{End}')
      expect(listbox.scrollTop).toBe(100 * 24 - 200)
    })
  })

  // L3–L4: N/A — nothing is refused, nothing is read.

  describe('edge cases', () => {
    it('comes back up to the first row on ‹home›, from the bottom', async () => {
      motion(false)
      const user = userEvent.setup()
      renderInEnglish(list(null))
      laidOut()
      const listbox = screen.getByRole('listbox')
      listbox.focus()
      await user.keyboard('{End}')
      expect(listbox.scrollTop).toBeGreaterThan(0)
      await user.keyboard('{Home}')
      expect(listbox.scrollTop).toBe(0)
    })

    it('names the keys’ row to assistive tech only while it is in the page', () => {
      renderInEnglish(list(null))
      const listbox = screen.getByRole('listbox')
      fireEvent.keyDown(listbox, { key: 'Home' })
      expect(listbox.getAttribute('aria-activedescendant')).toBe('territory-option-p0')
      listbox.scrollTop = 60 * 24
      fireEvent.scroll(listbox)
      expect(document.getElementById('territory-option-p0')).toBeNull()
      expect(listbox.hasAttribute('aria-activedescendant')).toBe(false)
    })

    it('opens the menu of a target scrolled out of the page at the edge of the list', () => {
      const onMenu = vi.fn()
      renderInEnglish(
        <TypedTerritoryList
          year={1100}
          rows={ROWS}
          targetId="p90"
          onChoose={vi.fn()}
          onMenu={onMenu}
          onRestack={vi.fn()}
          onEdit={vi.fn()}
          choice={[]}
          onChooseWith={vi.fn()}
          onNarrow={vi.fn()}
        />
      )
      const listbox = screen.getByRole('listbox')
      vi.spyOn(listbox, 'getBoundingClientRect').mockReturnValue(new DOMRect(900, 100, 280, 200))
      fireEvent.keyDown(listbox, { key: 'ContextMenu' })
      expect(onMenu).toHaveBeenCalledWith('p90', { x: 900, y: 300 })
    })
  })
})

/** France with its vassal Champagne, then Poland: a tree of three rows. */
const TREE: TerritoryRow[] = [
  { ...row('france'), name: 'Royaume de France' },
  { ...row('champagne'), name: 'Comté de Champagne', depth: 1, suzerainName: 'Royaume de France' },
  { ...row('pologne'), name: 'Pologne' },
]

/** The tree's list, aimed at one territory or none; a user to type in its filter, and the callbacks it reports to. */
function tree(targetId: string | null = null) {
  const onChoose = vi.fn()
  const onEdit = vi.fn()
  renderInEnglish(
    <TypedTerritoryList
      year={1100}
      rows={TREE}
      targetId={targetId}
      onChoose={onChoose}
      onMenu={vi.fn()}
      onRestack={vi.fn()}
      onEdit={onEdit}
      choice={[]}
      onChooseWith={vi.fn()}
      onNarrow={vi.fn()}
    />
  )
  return {
    user: userEvent.setup(),
    filter: screen.getByRole('searchbox', { name: 'Filter the territories' }),
    onChoose,
    onEdit,
  }
}

/** The names of the options listed, each with whether it is greyed. */
function listed(): string[] {
  return screen
    .getAllByRole('option')
    .map(
      (option) =>
        `${option.querySelector('.territory-row__name')?.textContent ?? ''}${option.getAttribute('data-dimmed') === 'true' ? ' (greyed)' : ''}`
    )
}

// CARTO-360, the dev, 2026-11-05: a field at the head of the list, filtering it as one types.
describe('TerritoryList — the filter (CARTO-360)', () => {
  describe('happy path', () => {
    it('lists the vassal found under its suzerain, greyed, and counts one of three', async () => {
      const { user, filter } = tree()
      await user.type(filter, 'champ')
      expect(listed()).toEqual(['Royaume de France (greyed)', 'Comté de Champagne'])
      expect(screen.getByText('1 of 3')).toBeTruthy()
    })
  })

  describe('variants', () => {
    it('finds a name typed without its accent', async () => {
      const { user, filter } = tree()
      await user.type(filter, 'comte')
      expect(listed()).toEqual(['Royaume de France (greyed)', 'Comté de Champagne'])
    })

    it('lists every territory again, none greyed, once ‹esc› clears the filter', async () => {
      const { user, filter } = tree()
      await user.type(filter, 'pol{Escape}')
      expect(listed()).toEqual(['Royaume de France', 'Comté de Champagne', 'Pologne'])
      expect(screen.getByText('3')).toBeTruthy()
    })
  })

  // L3–L4: N/A — nothing is refused, nothing is read.

  describe('edge cases', () => {
    it('walks the rows shown with the keys: ↓ from the top chooses Champagne, not Poland', async () => {
      const { user, filter, onChoose } = tree()
      await user.type(filter, 'champ')
      screen.getByRole('listbox').focus()
      await user.keyboard('{ArrowDown}{ArrowDown}{Enter}')
      expect(onChoose).toHaveBeenLastCalledWith('champagne')
    })

    it('opens no form on ‹enter› for a target the filter hides', async () => {
      const { user, filter, onEdit } = tree('pologne')
      await user.type(filter, 'champ')
      screen.getByRole('listbox').focus()
      await user.keyboard('{Enter}')
      expect(onEdit).not.toHaveBeenCalled()
    })

    it('still opens the target’s form on ‹enter› when the filter shows it', async () => {
      const { user, filter, onEdit } = tree('champagne')
      await user.type(filter, 'champ')
      screen.getByRole('listbox').focus()
      await user.keyboard('{Enter}')
      expect(onEdit).toHaveBeenCalledWith('champagne')
    })

    it('says that no territory answers, in place of the list', async () => {
      const { user, filter } = tree()
      await user.type(filter, 'kiev')
      expect(screen.queryByRole('listbox')).toBeNull()
      expect(screen.getByText('No territory answers “kiev”.')).toBeTruthy()
    })

    it('shows no filter over a year with no territory', () => {
      renderInEnglish(
        <TypedTerritoryList
          year={1100}
          rows={[]}
          targetId={null}
          onChoose={vi.fn()}
          onMenu={vi.fn()}
          onRestack={vi.fn()}
          onEdit={vi.fn()}
          choice={[]}
          onChooseWith={vi.fn()}
          onNarrow={vi.fn()}
        />
      )
      expect(screen.queryByRole('searchbox')).toBeNull()
    })
  })
})
