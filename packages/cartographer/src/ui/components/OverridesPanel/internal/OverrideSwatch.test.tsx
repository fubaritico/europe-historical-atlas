import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { renderInEnglish } from '../../../testing/renderInEnglish'

import { OverrideSwatch } from './OverrideSwatch'

/**
 * Mount the square.
 * @param ink - the ink the override sets
 * @param defaultOpen - the picker open from the start: jsdom cannot click a `popovertarget` open
 * @returns the callback's spy
 */
function mount(ink: string | null, defaultOpen = false) {
  const onInk = vi.fn()
  renderInEnglish(
    <OverrideSwatch
      shown={ink ?? '#f3e7cd'}
      ink={ink}
      label="Colour of the stretch"
      onInk={onInk}
      defaultOpen={defaultOpen}
    />
  )
  return onInk
}

describe('OverrideSwatch', () => {
  describe('happy path', () => {
    // The click that opens it is the browser's `popovertarget`, absent from jsdom.
    it('shows the line’s colour on a button that opens the picker', () => {
      mount('#aa2200')
      const swatch = screen.getByRole('button', { name: 'Colour of the stretch' })
      expect(swatch.getAttribute('style')).toContain('background')
      expect(swatch.getAttribute('popovertarget')).not.toBeNull()
    })
  })

  describe('variants', () => {
    it('shows the rule’s colour when the override sets none, and opens the picker on automatic', () => {
      mount(null, true)
      expect(
        screen.getByRole('button', { name: 'Colour of the stretch' }).getAttribute('style')
      ).toContain('rgb(243, 231, 205)')
      expect(screen.getByRole('radio', { name: 'Automatic', checked: true })).toBeDefined()
    })

    it('gives the line back to the rule’s colour on automatic', async () => {
      const onInk = mount('#aa2200', true)
      await userEvent.setup().click(screen.getByRole('radio', { name: 'Automatic' }))
      expect(onInk).toHaveBeenCalledWith(null)
    })
  })

  // L3, L4: N/A — the picker hands a colour or automatic; the design system validates the hex typed.

  describe('edge cases', () => {
    it('names the picker after the line', () => {
      mount('#aa2200', true)
      expect(screen.getByRole('dialog', { name: 'Colour of the stretch' })).toBeDefined()
    })
  })
})
