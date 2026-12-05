// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest'

import { QUIET_FOCUS_ATTRIBUTE, quietFocus } from './quietFocus'

/**
 * A button in the page, and another to take the focus away.
 * @returns the two buttons
 */
function buttons(): { name: HTMLButtonElement; other: HTMLButtonElement } {
  const name = document.createElement('button')
  const other = document.createElement('button')
  document.body.append(name, other)
  return { name, other }
}

afterEach(() => {
  document.body.replaceChildren()
})

describe('quietFocus', () => {
  describe('happy path', () => {
    it('gives the element the focus, marked as quiet', () => {
      const { name } = buttons()
      quietFocus(name)
      expect([document.activeElement === name, name.hasAttribute(QUIET_FOCUS_ATTRIBUTE)]).toEqual([
        true,
        true,
      ])
    })
  })

  describe('variants', () => {
    it('is no longer quiet once the focus has left', () => {
      const { name, other } = buttons()
      quietFocus(name)
      other.focus()
      expect(name.hasAttribute(QUIET_FOCUS_ATTRIBUTE)).toBe(false)
    })

    it('is no longer quiet once a key is pressed on it: the keyboard has it', () => {
      const { name } = buttons()
      quietFocus(name)
      name.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
      expect([document.activeElement === name, name.hasAttribute(QUIET_FOCUS_ATTRIBUTE)]).toEqual([
        true,
        false,
      ])
    })
  })

  describe('edge cases', () => {
    it('stays quiet when given the focus quietly twice, and leaves no mark behind once it goes', () => {
      const { name, other } = buttons()
      quietFocus(name)
      quietFocus(name)
      other.focus()
      name.focus()
      expect(name.hasAttribute(QUIET_FOCUS_ATTRIBUTE)).toBe(false)
    })
  })

  // L3, L4: N/A — nothing is handled: an element not in the page takes no focus, the browser's own answer.
})
