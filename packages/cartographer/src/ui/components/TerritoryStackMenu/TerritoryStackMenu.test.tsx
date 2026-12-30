import { afterEach, describe, expect, it, vi } from 'vitest'

import { renderInEnglish } from '../../testing/renderInEnglish'

import { TerritoryStackMenu } from './TerritoryStackMenu'

const ALL = { front: true, forward: true, backward: true, back: true }

/**
 * Mount the menu at a point, its box measured at 180×100 in an 800×600 window.
 * @param at - where it is asked for
 * @returns its element
 */
function mountAt(at: { x: number; y: number }): HTMLElement {
  vi.stubGlobal('innerWidth', 800)
  vi.stubGlobal('innerHeight', 600)
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue(
    new DOMRect(at.x, at.y, 180, 100)
  )
  const { container } = renderInEnglish(
    <TerritoryStackMenu
      name="France"
      at={at}
      moves={ALL}
      onChoose={vi.fn()}
      onEdit={vi.fn()}
      onSync={vi.fn()}
      onCopy={vi.fn()}
      onCopySheet={vi.fn()}
      paste={{ label: 'Paste', enabled: false }}
      onPaste={vi.fn()}
      onClose={vi.fn()}
    />
  )
  const shell = container.querySelector<HTMLElement>('.territory-stack-menu')
  if (shell === null) throw new Error('no menu')
  return shell
}

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe('TerritoryStackMenu', () => {
  describe('happy path', () => {
    it('shows each command’s keys at its row’s end, and announces them', () => {
      const shell = mountAt({ x: 100, y: 100 })
      const front = [...shell.querySelectorAll('[role="option"]')].find((option) =>
        option.textContent.startsWith('Bring to Front')
      )
      expect(front?.querySelector('kbd')?.textContent).toBe('⇧⌘↑')
      expect(front?.querySelector('kbd')?.getAttribute('aria-hidden')).toBe('true')
      expect(front?.getAttribute('aria-keyshortcuts')).toBe(
        'Meta+Shift+ArrowUp Control+Shift+ArrowUp'
      )
    })

    it('opens at the point when it fits', () => {
      const shell = mountAt({ x: 100, y: 100 })
      expect([shell.style.left, shell.style.top]).toEqual(['100px', '100px'])
    })
  })

  // The dev, 2026-11-05: Copy and Copy the sheet in a territory's menu, and the paste named after the clipboard.
  describe('the clipboard’s commands', () => {
    it('lists Copy territory and Copy sheet with their keys, then the paste as it is named', () => {
      const shell = mountAt({ x: 100, y: 100 })
      const rows = [...shell.querySelectorAll('[role="option"]')].map((option) => [
        option.querySelector('.territory-stack-menu__label')?.textContent ?? option.textContent,
        option.querySelector('kbd')?.textContent ?? null,
        option.getAttribute('aria-disabled') === 'true',
      ])

      expect(rows.slice(1, 5)).toEqual([
        ['Synchronize with the CMS…', null, false],
        ['Copy territory', '⌘C', false],
        ['Copy sheet', '⇧⌘C', false],
        ['Paste', '⌘V', true],
      ])
    })
  })

  describe('variants', () => {
    // ARCH-004 / A11Y-007: folded back inside the window rather than cut by its edge.
    it('flips above and to the left of a point in the window’s corner', () => {
      const shell = mountAt({ x: 790, y: 590 })
      expect([shell.style.left, shell.style.top]).toEqual(['610px', '490px'])
    })
  })

  // L3/L4: N/A — the arithmetic is placeMenu's, tested there; this is the wiring.
  // L5: the menu larger than the window is placeMenu's edge case.
})
