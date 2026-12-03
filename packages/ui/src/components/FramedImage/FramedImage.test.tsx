import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { FramedImage } from './FramedImage'

describe('FramedImage', () => {
  describe('happy path', () => {
    it('shows the picture with its description, inside the frame « Entrelacs »', () => {
      const { container } = render(
        <FramedImage src="/images/atlas-1100.jpg" alt="L’atlas en 1100, vu de loin" />
      )
      const image = screen.getByRole('img', { name: 'L’atlas en 1100, vu de loin' })
      expect(image.getAttribute('src')).toBe('/images/atlas-1100.jpg')
      const frame = container.firstElementChild
      expect(frame?.classList.contains('fr')).toBe(true)
      expect(frame?.classList.contains('v-entrelacs')).toBe(true)
      expect(frame?.classList.contains('atlas-framed-image')).toBe(true)
      expect(frame?.contains(image)).toBe(true)
    })
  })

  describe('variants', () => {
    it('keeps the caller’s class on the frame', () => {
      const { container } = render(<FramedImage src="/a.jpg" alt="a" className="marge" />)
      expect(container.firstElementChild?.classList.contains('marge')).toBe(true)
    })
  })

  describe('managed errors', () => {
    // L3: N/A — an address and a description are all it takes; the types require both.
    it('has no band and no button: the frame only dresses', () => {
      const { container } = render(<FramedImage src="/a.jpg" alt="a" />)
      expect(container.querySelector('.fr-band')).toBeNull()
      expect(container.querySelector('button')).toBeNull()
    })
  })

  describe('unmanaged errors', () => {
    // L4: N/A — the browser loads the picture; a picture that does not come shows its description.
    it('keeps the description a missing picture would show', () => {
      render(<FramedImage src="/absente.jpg" alt="L’atlas" />)
      expect(screen.getByAltText('L’atlas')).toBeTruthy()
    })
  })

  describe('edge cases', () => {
    it('takes an empty description, a picture then decorative', () => {
      const { container } = render(<FramedImage src="/a.jpg" alt="" />)
      expect(container.querySelector('img')?.getAttribute('alt')).toBe('')
    })
  })
})
