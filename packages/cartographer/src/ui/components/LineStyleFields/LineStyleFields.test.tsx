import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { renderInEnglish } from '../../testing/renderInEnglish'

import { LineStyleFields } from './LineStyleFields'

import type { LineStyleFieldsProps } from './LineStyleFields'

/*
 * The fields alone; `LinePanel/internal/LineView.test.tsx` and `OverridesPanel.test.tsx` prove them in their two homes.
 */

/**
 * Mount the fields with spies.
 * @param props - what is in force
 * @returns the spies
 */
function mount(props: Partial<LineStyleFieldsProps> = {}) {
  const spies = {
    onHand: vi.fn(),
    onColor: vi.fn(),
    onWeight: vi.fn(),
    onCopy: vi.fn(),
    onStyle: vi.fn(),
  }
  renderInEnglish(
    <LineStyleFields
      hand={null}
      mixed={false}
      color={null}
      weight={null}
      copied={null}
      {...spies}
      {...props}
    />
  )
  return spies
}

describe('LineStyleFields', () => {
  describe('happy path', () => {
    it('offers the pattern, the ink and the weight, and reports a choice', async () => {
      const spies = mount()
      expect(screen.getByRole('group', { name: 'Pattern' })).toBeDefined()
      expect(screen.getByRole('group', { name: 'Colour' })).toBeDefined()
      const user = userEvent.setup()
      await user.click(screen.getByRole('button', { name: 'Dotted' }))
      await user.click(screen.getByRole('button', { name: 'Heavy' }))
      expect(spies.onHand).toHaveBeenCalledWith('dotted')
      expect(spies.onWeight).toHaveBeenCalledWith(1.5)
    })
  })

  describe('variants', () => {
    it('marks the pattern and the weight in force', () => {
      mount({ hand: 'dashed', weight: 2 })
      expect(screen.getByRole('button', { name: 'Dashed' }).getAttribute('aria-pressed')).toBe(
        'true'
      )
      expect(screen.getByRole('button', { name: 'Very heavy' }).getAttribute('aria-pressed')).toBe(
        'true'
      )
    })
  })

  // The dev, 2026-12-07: copy a line's style, paste it on another.
  describe('copy and paste', () => {
    it('copies the style in force', async () => {
      const spies = mount({ hand: 'dotted', color: '#aa2200', weight: 1.5 })
      await userEvent.setup().click(screen.getByRole('button', { name: 'Copy the style' }))
      expect(spies.onCopy).toHaveBeenCalledWith({ hand: 'dotted', color: '#aa2200', weight: 1.5 })
    })

    it('pastes the style copied', async () => {
      const copied = { hand: 'double', color: null, weight: 2 }
      const spies = mount({ copied })
      await userEvent.setup().click(screen.getByRole('button', { name: 'Paste the style' }))
      expect(spies.onStyle).toHaveBeenCalledWith(copied)
    })
  })

  describe('managed errors', () => {
    it('greys paste until a style is copied, and says why on a click', async () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
      const spies = mount()
      const paste = screen.getByRole('button', { name: 'Paste the style' })
      expect(paste.getAttribute('aria-disabled')).toBe('true')
      expect(paste.getAttribute('title')).toContain('Nothing to paste')
      await userEvent.setup().click(paste)
      expect(spies.onStyle).not.toHaveBeenCalled()
      expect(warn).toHaveBeenCalledOnce()
      warn.mockRestore()
    })
  })

  // L4: N/A — a view over values the caller read.

  describe('edge cases', () => {
    it('marks no pattern when what is dressed carries several', () => {
      mount({ hand: null, mixed: true })
      expect(
        within(screen.getByRole('group', { name: 'Pattern' }))
          .getByRole('button', { name: 'Auto' })
          .getAttribute('aria-pressed')
      ).toBe('false')
    })
  })
})
