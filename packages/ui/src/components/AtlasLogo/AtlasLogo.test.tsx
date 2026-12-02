import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { AtlasLogo } from './AtlasLogo'

/**
 * The logo's element.
 * @param container - where it was rendered
 * @returns the medallion
 */
function logoIn(container: HTMLElement): Element {
  const logo = container.querySelector('.atlas-logo')
  if (logo === null) throw new Error('no logo rendered')
  return logo
}

describe('AtlasLogo', () => {
  describe('happy path', () => {
    it('draws the Λ in its medallion, hidden from a screen reader, still', () => {
      const { container } = render(<AtlasLogo tone="sombre" />)
      const logo = logoIn(container)
      expect(logo.getAttribute('aria-hidden')).toBe('true')
      expect(logo.querySelector('.atlas-logo__letter')?.textContent).toBe('Λ')
      expect(logo.className.split(' ')).toEqual(['atlas-logo', 'sombre'])
    })
  })

  describe('variants', () => {
    it('turns its Λ when animated', () => {
      const { container } = render(<AtlasLogo tone="sombre" animated />)
      expect(logoIn(container).className.split(' ')).toContain('anime')
    })

    it('takes the light tone, the inner ring, the large size and the caller’s class', () => {
      const { container } = render(
        <AtlasLogo tone="clair" ring large className="fr-mark-piece top" />
      )
      expect(logoIn(container).className.split(' ')).toEqual(
        expect.arrayContaining(['clair', 'anneau', 'grand', 'fr-mark-piece', 'top'])
      )
    })
  })

  // L3, L4: N/A — a drawing from its props, nothing read from outside.
  // L5: N/A — every prop is typed and bounded.
})
