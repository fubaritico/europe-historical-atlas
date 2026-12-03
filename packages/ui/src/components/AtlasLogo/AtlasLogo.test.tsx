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

    it('turns as a medal by default, its turn the stylesheet’s own', () => {
      const { container } = render(<AtlasLogo tone="sombre" animated />)
      const logo = logoIn(container) as HTMLElement
      expect(logo.className.split(' ')).not.toContain('tourne')
      expect(logo.style.getPropertyValue('--atlas-logo-turn')).toBe('')
    })

    it('spins without a rest, at the pace it is given (the loading screen, ATLAS-523)', () => {
      const { container } = render(
        <AtlasLogo tone="sombre" animated motion="spin" turnSeconds={1.5} />
      )
      const logo = logoIn(container) as HTMLElement
      expect(logo.className.split(' ')).toEqual(expect.arrayContaining(['anime', 'tourne']))
      expect(logo.style.getPropertyValue('--atlas-logo-turn')).toBe('1.5s')
    })

    it('does not spin when it is not animated, whatever its motion', () => {
      const { container } = render(<AtlasLogo tone="sombre" motion="spin" />)
      expect(logoIn(container).className.split(' ')).toEqual(['atlas-logo', 'sombre'])
    })

    it('draws lot B’s own Λ as a pastille, the medallion otherwise', () => {
      const { container } = render(<AtlasLogo tone="sombre" variant="pastille" />)
      expect(logoIn(container).className.split(' ')).toEqual(['atlas-logo', 'sombre', 'pastille'])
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
