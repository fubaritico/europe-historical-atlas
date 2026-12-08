import { fireEvent, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { renderInEnglish } from '../../testing/renderInEnglish'

import { LineStyleFields } from './LineStyleFields'

import type { LineStyleFieldsProps } from './LineStyleFields'

/*
 * The fields alone, laid out as the dev's mockup of 2026-12-08; `LinePanel/internal/LineView.test.tsx` and
 * `OverridesPanel.test.tsx` prove them in their two homes.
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
    onOpacity: vi.fn(),
    onCloseUpOnly: vi.fn(),
    onCopy: vi.fn(),
    onStyle: vi.fn(),
  }
  renderInEnglish(
    <LineStyleFields
      hand={null}
      mixed={false}
      color={null}
      weight={null}
      opacity={null}
      closeUpOnly={null}
      copied={null}
      {...spies}
      {...props}
    />
  )
  return spies
}

/**
 * Open a list by its label and choose one of its options.
 * @param label - the row's label, the start of its trigger's name
 * @param option - the option's name
 */
async function choose(label: string, option: string): Promise<void> {
  const user = userEvent.setup()
  await user.click(screen.getByRole('button', { name: new RegExp(`^${label}`) }))
  await user.click(screen.getByRole('option', { name: option }))
}

/**
 * The opacity's number field.
 * @returns the input
 */
function opacityNumber(): HTMLInputElement {
  return screen.getByRole('spinbutton', { name: 'Opacity, in percent' })
}

describe('LineStyleFields', () => {
  describe('happy path', () => {
    it('offers the weight and the pattern as lists, and reports a choice', async () => {
      const spies = mount()
      await choose('Style', 'Dotted')
      await choose('Weight', 'Heavy')
      expect(spies.onHand).toHaveBeenCalledWith('dotted')
      expect(spies.onWeight).toHaveBeenCalledWith(1.5)
    })

    it('lays a typed opacity in percent, from 0 to 1, on ‹enter›', async () => {
      const spies = mount()
      const user = userEvent.setup()
      await user.type(opacityNumber(), '60')
      expect(spies.onOpacity).not.toHaveBeenCalled()
      await user.keyboard('{Enter}')
      expect(spies.onOpacity).toHaveBeenCalledExactlyOnceWith(0.6)
    })
  })

  describe('variants', () => {
    it('lays an ink once it settles, never while it is being typed or dragged', async () => {
      const spies = mount()
      const user = userEvent.setup()
      const hex = screen.getByRole('textbox', { name: /Hex/ })
      await user.clear(hex)
      // A complete hex previews live (`onChange`), as a drag does — the map is not written yet.
      await user.type(hex, '#1e90ff')
      expect(spies.onColor).not.toHaveBeenCalled()
      await user.keyboard('{Enter}')
      expect(spies.onColor).toHaveBeenCalledExactlyOnceWith('#1e90ff')
    })

    it('shows the opacity in force in percent, and the rule’s as empty', () => {
      mount({ opacity: 0.35 })
      expect(opacityNumber().value).toBe('35')
    })

    it('lays the dressing close up only, and back everywhere', async () => {
      const spies = mount()
      await choose('Visible', 'Close up (level 2 on)')
      expect(spies.onCloseUpOnly).toHaveBeenLastCalledWith(true)
      await choose('Visible', 'Everywhere')
      expect(spies.onCloseUpOnly).toHaveBeenLastCalledWith(null)
    })

    it('lays the opacity when the slider is let go, not while it moves', () => {
      const spies = mount()
      const slider = screen.getByRole('slider', { name: 'Opacity' })
      fireEvent.change(slider, { target: { value: '40' } })
      expect(spies.onOpacity).not.toHaveBeenCalled()
      expect(opacityNumber().value).toBe('40')
      fireEvent.pointerUp(slider)
      fireEvent.keyUp(slider)
      fireEvent.blur(slider)
      expect(spies.onOpacity).toHaveBeenLastCalledWith(0.4)
    })
  })

  // The dev, 2026-12-07: copy a line's style, paste it on another.
  describe('copy and paste', () => {
    it('copies the whole style in force, its opacity and its reach included', async () => {
      const spies = mount({
        hand: 'dotted',
        color: '#aa2200',
        weight: 1.5,
        opacity: 0.5,
        closeUpOnly: true,
      })
      await userEvent.setup().click(screen.getByRole('button', { name: 'Copy the style' }))
      expect(spies.onCopy).toHaveBeenCalledWith({
        hand: 'dotted',
        color: '#aa2200',
        weight: 1.5,
        opacity: 0.5,
        closeUpOnly: true,
      })
    })

    it('pastes the style copied', async () => {
      const copied = { hand: 'double', color: null, weight: 2, opacity: null, closeUpOnly: null }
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

    it('brings an opacity typed outside 0–100 inside, and says so', async () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
      const spies = mount()
      const user = userEvent.setup()
      await user.type(opacityNumber(), '140{Enter}')
      expect(spies.onOpacity).toHaveBeenCalledExactlyOnceWith(1)
      expect(warn).toHaveBeenCalledOnce()
      warn.mockRestore()
    })
  })

  // L4: N/A — a view over values the caller read.

  describe('edge cases', () => {
    it('gives the opacity back to the rule when its number is emptied', async () => {
      const spies = mount({ opacity: 0.5 })
      const user = userEvent.setup()
      await user.clear(opacityNumber())
      await user.keyboard('{Enter}')
      expect(spies.onOpacity).toHaveBeenCalledExactlyOnceWith(null)
    })

    it('takes back a number being typed on ‹escape›, laying nothing', async () => {
      const spies = mount({ opacity: 0.5 })
      const user = userEvent.setup()
      await user.type(opacityNumber(), '9{Escape}')
      expect(opacityNumber().value).toBe('50')
      expect(spies.onOpacity).not.toHaveBeenCalled()
    })
  })
})
