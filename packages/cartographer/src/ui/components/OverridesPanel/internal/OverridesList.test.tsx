import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { renderInEnglish } from '../../../testing/renderInEnglish'

import { OverridesList } from './OverridesList'

import type { OverrideRow } from '../utils/overrideRows'

const DOTTED: OverrideRow = {
  kind: 'run',
  index: 0,
  hand: 'dotted',
  color: null,
  weight: null,
  opacity: null,
  closeUpOnly: null,
  label: '32 segments · Royaume de France – Royaume de Bourgogne',
  between: 'Royaume de France – Royaume de Bourgogne',
  shownColor: '#f3e7cd',
  segments: [[1, 2]],
  pair: null,
  orphaned: false,
}

/**
 * Mount the list with spies.
 * @param rows - the rows
 * @returns the spies
 */
function mount(rows: readonly OverrideRow[]) {
  const spies = {
    onInk: vi.fn(),
    onCopy: vi.fn(),
    onPaste: vi.fn(),
    onEdit: vi.fn(),
    onClear: vi.fn(),
  }
  renderInEnglish(<OverridesList rows={rows} canPaste {...spies} />)
  return spies
}

/**
 * Hover the row's name and read its tooltip, as `{Cities}`' test reads a dot's.
 * @returns the tooltip's text
 */
async function tooltipOfName() {
  const name = document.querySelector<HTMLElement>('.override-row__name')
  if (name === null) throw new Error('no name')
  await userEvent.setup().hover(name)
  return (await screen.findByRole('tooltip')).textContent
}

describe('OverridesList', () => {
  describe('happy path', () => {
    // The dev's layout, 2026-12-07: the colour square, the name — whom it separates and its weight — the pencil, the bin.
    it('lays a row out as the colour square, the name, the pencil and the bin', () => {
      mount([DOTTED])
      const row = screen.getByRole('listitem')
      expect(row.querySelector('.override-row__swatch')?.getAttribute('style')).toContain(
        'background'
      )
      expect(screen.getByText('Override 1 - normal')).toBeDefined()
      expect(screen.getByRole('button', { name: 'Edit Override 1' })).toBeDefined()
      expect(screen.getByRole('button', { name: 'Delete Override 1' })).toBeDefined()
    })

    it('reports its row on the pencil and on the bin', async () => {
      const spies = mount([DOTTED])
      const user = userEvent.setup()
      await user.click(screen.getByRole('button', { name: 'Edit Override 1' }))
      expect(spies.onEdit).toHaveBeenCalledWith(DOTTED, 'Override 1')
      await user.click(screen.getByRole('button', { name: 'Delete Override 1' }))
      expect(spies.onClear).toHaveBeenCalledWith(DOTTED, 'Override 1')
    })

    // The dev, 2026-12-08: the list clickable as the cities' and the territories' are — the name opens the edit dialog.
    it('opens the edit dialog on a click on the name, as the pencil does', async () => {
      const spies = mount([DOTTED])
      await userEvent.setup().click(screen.getByRole('button', { name: 'Override 1 - normal' }))
      expect(spies.onEdit).toHaveBeenCalledWith(DOTTED, 'Override 1')
      expect(spies.onClear).not.toHaveBeenCalled()
    })
  })

  describe('variants', () => {
    it('names the weight the override sets', () => {
      mount([{ ...DOTTED, weight: 1.5 }])
      expect(screen.getByText('Override 1 - heavy')).toBeDefined()
    })

    it('describes the whole of it in the tooltip: what it dresses and what it sets (CARTO-665)', async () => {
      mount([{ ...DOTTED, color: '#aa2200', weight: 1.5 }])
      expect(await tooltipOfName()).toBe('1 segment · dotted · colour #aa2200 · heavy')
    })

    it('says a pair entry that sets no style states only a fact', async () => {
      mount([
        { ...DOTTED, kind: 'pair', hand: null, label: 'whole border · A – B', between: 'A – B' },
      ])
      expect(await tooltipOfName()).toBe('whole border · A – B · fact')
    })
  })

  // The dev, 2026-12-07: never the territories' names — a stretch on a suzerain's extent runs along twenty of them.
  describe('names by place', () => {
    it('numbers the rows in order, whatever territories they run along', () => {
      mount([DOTTED, { ...DOTTED, index: 1, weight: 1.5 }])
      expect(screen.getByText('Override 1 - normal')).toBeDefined()
      expect(screen.getByText('Override 2 - heavy')).toBeDefined()
      expect(screen.queryByText(/Royaume de France/)).toBeNull()
    })
  })

  describe('copy and paste', () => {
    it('copies a row’s style and pastes on another, each reporting its row', async () => {
      const second = { ...DOTTED, index: 1 }
      const spies = mount([DOTTED, second])
      const user = userEvent.setup()
      await user.click(screen.getByRole('button', { name: 'Copy the style of Override 1' }))
      expect(spies.onCopy).toHaveBeenCalledWith(DOTTED)
      await user.click(screen.getByRole('button', { name: 'Paste the style on Override 2' }))
      expect(spies.onPaste).toHaveBeenCalledWith(second, 'Override 2')
    })
  })

  describe('managed errors', () => {
    it('marks an orphaned stretch, still listed and deletable', () => {
      mount([{ ...DOTTED, orphaned: true }])
      expect(screen.getByRole('listitem').getAttribute('data-orphaned')).toBe('true')
      expect(screen.getByRole('button', { name: /^Delete/ })).toBeDefined()
    })
  })

  // L4: N/A — a view; each change is the slice's undoable step.

  describe('edge cases', () => {
    it('says so when nothing is overridden', () => {
      mount([])
      expect(screen.getByText(/Nothing overridden/)).toBeDefined()
    })
  })
})
