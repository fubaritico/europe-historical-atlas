import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { TitleBand } from './TitleBand'

describe('TitleBand', () => {
  describe('happy path', () => {
    it('names the page by its one h1, between two double rules, a frieze under them', () => {
      const { container } = render(<TitleBand title="Les sources" />)
      expect(screen.getByRole('heading', { level: 1, name: 'Les sources' })).toBeTruthy()
      const band = container.firstElementChild
      const parts = [...(band?.children ?? [])].map((child) => child.className)
      expect(parts[0]).toContain('atlas-separator--double')
      expect(parts[1]).toContain('atlas-text--title')
      expect(parts[2]).toContain('atlas-separator--double')
      expect(parts[3]).toContain('atlas-separator--frieze')
    })
  })

  describe('variants', () => {
    it('draws the lettering and reads the title, when the two differ', () => {
      render(<TitleBand title="L'Atlas" lettering="L'λtlλs" />)
      const heading = screen.getByRole('heading', { level: 1 })
      expect(heading.querySelector('.atlas-visually-hidden')?.textContent).toBe("L'Atlas")
      expect(heading.querySelector('[aria-hidden="true"]')?.textContent).toBe("L'λtlλs")
    })

    it('draws the title itself without a lettering', () => {
      render(<TitleBand title="À propos" />)
      const heading = screen.getByRole('heading', { level: 1 })
      expect(heading.textContent).toBe('À propos')
      expect(heading.querySelector('[aria-hidden="true"]')).toBeNull()
    })
  })

  describe('managed errors', () => {
    // L3: N/A — a title is all it takes; the types require it.
    it('has no error path', () => {
      render(<TitleBand title="Atlas" />)
      expect(screen.getAllByRole('heading')).toHaveLength(1)
    })
  })

  describe('unmanaged errors', () => {
    // L4: N/A — nothing is fetched or read.
    it('hides its rules and frieze from a screen reader', () => {
      const { container } = render(<TitleBand title="Atlas" />)
      expect(container.querySelectorAll('.atlas-separator[aria-hidden="true"]')).toHaveLength(3)
    })
  })

  describe('edge cases', () => {
    it('takes an empty lettering as a lettering, the title still read', () => {
      render(<TitleBand title="Atlas" lettering="" />)
      expect(screen.getByRole('heading', { level: 1, name: 'Atlas' })).toBeTruthy()
    })
  })
})
