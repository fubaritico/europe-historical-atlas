import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { Kbd } from './Kbd'

describe('Kbd', () => {
  describe('happy path', () => {
    it('writes a key as a kbd element, in its class', () => {
      const { container } = render(<Kbd>échap</Kbd>)
      const key = container.querySelector('kbd')
      expect(key?.textContent).toBe('échap')
      expect(key?.classList.contains('atlas-kbd')).toBe(true)
    })
  })

  describe('variants', () => {
    it('writes a one-character key the same way', () => {
      const { container } = render(<Kbd>?</Kbd>)
      expect(container.querySelector('kbd.atlas-kbd')?.textContent).toBe('?')
    })
  })

  // L3: N/A — a name is all it takes.

  describe('unmanaged errors', () => {
    // Nothing is fetched or read: what is guarded is what a screen reader meets.
    it('stays visible to a screen reader, the key being the sentence’s meaning', () => {
      const { container } = render(<Kbd>échap</Kbd>)
      expect(container.querySelector('kbd')?.hasAttribute('aria-hidden')).toBe(false)
    })
  })

  describe('edge cases', () => {
    it('sits inside a sentence', () => {
      const { container } = render(
        <p>
          <Kbd>échap</Kbd> ramène en arrière.
        </p>
      )
      expect(container.querySelector('p')?.textContent).toBe('échap ramène en arrière.')
    })
  })
})
