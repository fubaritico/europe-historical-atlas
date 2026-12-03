import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { SectionHeading } from './SectionHeading'

describe('SectionHeading', () => {
  describe('happy path', () => {
    it('sets the heading as an h2, between two rules hidden from a screen reader', () => {
      const { container } = render(<SectionHeading title="La légende" />)
      expect(screen.getByRole('heading', { level: 2, name: 'La légende' })).toBeTruthy()
      const rules = container.querySelectorAll('.atlas-section-heading__rule[aria-hidden="true"]')
      expect(rules).toHaveLength(2)
      expect(container.firstElementChild?.firstElementChild).toBe(rules[0])
      expect(container.firstElementChild?.lastElementChild).toBe(rules[1])
    })
  })

  describe('variants', () => {
    it('puts its remark after the heading, before the right rule', () => {
      const { container } = render(
        <SectionHeading title="Date par date" note="du plus ancien au plus récent" />
      )
      const note = screen.getByText('du plus ancien au plus récent')
      expect(note.classList.contains('atlas-text--aside')).toBe(true)
      expect(note.nextElementSibling).toBe(container.firstElementChild?.lastElementChild)
    })

    it('carries the id a section names it by', () => {
      render(<SectionHeading title="Ce que l’on voit" id="voir" />)
      expect(screen.getByRole('heading', { level: 2 }).id).toBe('voir')
    })
  })

  describe('managed errors', () => {
    // L3: N/A — a title is all it takes; the types require it.
    it('has no remark when none is given', () => {
      const { container } = render(<SectionHeading title="Qui" />)
      expect(container.querySelector('.atlas-section-heading__note')).toBeNull()
    })
  })

  describe('unmanaged errors', () => {
    // L4: N/A — nothing is fetched or read.
    it('has no id when none is given', () => {
      render(<SectionHeading title="Qui" />)
      expect(screen.getByRole('heading').hasAttribute('id')).toBe(false)
    })
  })

  describe('edge cases', () => {
    it('keeps a long heading whole', () => {
      render(<SectionHeading title="Ce que l’on ne voit pas encore" />)
      expect(screen.getByRole('heading').textContent).toBe('Ce que l’on ne voit pas encore')
    })
  })
})
