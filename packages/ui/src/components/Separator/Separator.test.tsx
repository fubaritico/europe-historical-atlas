import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { Separator } from './Separator'
import { SEPARATOR_VARIANTS } from './separatorVariants'

describe('Separator', () => {
  describe('happy path', () => {
    it('draws two rules, hidden from a screen reader', () => {
      const { container } = render(<Separator variant="double" />)
      const separator = container.firstElementChild
      expect(separator?.classList.contains('atlas-separator--double')).toBe(true)
      expect(separator?.getAttribute('aria-hidden')).toBe('true')
    })
  })

  describe('variants', () => {
    it.each(SEPARATOR_VARIANTS)('draws the %s variant by its class', (variant) => {
      const { container } = render(<Separator variant={variant} />)
      expect(container.firstElementChild?.classList.contains(`atlas-separator--${variant}`)).toBe(
        true
      )
    })

    it('draws the fleuron between two rules, the others with no child', () => {
      const fleuron = render(<Separator variant="fleuron" />).container.firstElementChild
      expect(fleuron?.querySelectorAll('.atlas-separator__line')).toHaveLength(2)
      expect(fleuron?.querySelector('svg.atlas-separator__fleuron')).not.toBeNull()
      const frieze = render(<Separator variant="frieze" />).container.firstElementChild
      expect(frieze?.childElementCount).toBe(0)
    })

    it('keeps the caller’s class', () => {
      const { container } = render(<Separator variant="fleuron" className="fin" />)
      expect(container.firstElementChild?.classList.contains('fin')).toBe(true)
    })
  })

  // L3: N/A — a drawing, no input it could refuse.

  describe('unmanaged errors', () => {
    // Nothing is fetched or read: what is guarded is what a screen reader meets.
    it('exposes nothing to the accessibility tree', () => {
      const { container } = render(<Separator variant="fleuron" />)
      expect(container.querySelector('[aria-hidden="true"]')).toBe(container.firstElementChild)
    })
  })

  describe('edge cases', () => {
    it('stands several times on one page, each its own', () => {
      const { container } = render(
        <>
          <Separator variant="double" />
          <Separator variant="double" />
        </>
      )
      expect(container.querySelectorAll('.atlas-separator--double')).toHaveLength(2)
    })
  })
})
