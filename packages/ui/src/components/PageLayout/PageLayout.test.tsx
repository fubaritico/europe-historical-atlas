import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { PageLayout } from './PageLayout'

describe('PageLayout', () => {
  describe('happy path', () => {
    it('lays the title band, then the content in the reading column', () => {
      const { container } = render(
        <PageLayout title="Sources">
          <p>Le contenu.</p>
        </PageLayout>
      )
      expect(screen.getByRole('heading', { level: 1, name: 'Sources' })).toBeTruthy()
      const [band, column] = [...(container.querySelector('article')?.children ?? [])]
      expect(band?.classList.contains('atlas-title-band')).toBe(true)
      expect(column?.className).toBe('atlas-page__column')
      expect(column?.textContent).toBe('Le contenu.')
    })
  })

  describe('variants', () => {
    it('draws the title’s lettering when it differs, reading the title', () => {
      render(<PageLayout title="L'Atlas" lettering="L'λtlλs" />)
      expect(screen.getByRole('heading', { level: 1 }).textContent).toContain("L'λtlλs")
    })
  })

  describe('managed errors', () => {
    // L3: N/A — a title and some content are all it takes; the types require the title.
    it('lays an empty column for a page with no content yet', () => {
      const { container } = render(<PageLayout title="Mentions légales" />)
      expect(container.querySelector('.atlas-page__column')?.childElementCount).toBe(0)
    })
  })

  describe('unmanaged errors', () => {
    // L4: N/A — nothing is fetched or read.
    it('keeps the page’s one h1, whatever its content holds', () => {
      render(
        <PageLayout title="À propos">
          <h2>Une section</h2>
        </PageLayout>
      )
      expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1)
    })
  })

  describe('edge cases', () => {
    it('reads the lettering as the title for a screen reader', () => {
      render(<PageLayout title="L'Atlas" lettering="L'λtlλs" />)
      expect(screen.getByRole('heading', { level: 1, name: "L'Atlas" })).toBeTruthy()
    })
  })
})
