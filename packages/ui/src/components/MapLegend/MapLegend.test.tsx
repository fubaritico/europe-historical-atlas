import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { LEGEND_GLYPHS } from './legendGlyphs'
import { MapLegend } from './MapLegend'

import type { LegendEntry } from './legendGlyphs'

/** Plate 16's four entries. */
const ENTRIES: readonly LegendEntry[] = [
  { glyph: 'swords', term: 'Épées croisées', line: 'Une bataille, un siège.' },
  { glyph: 'cross', term: 'La croix', line: 'Un concile, une fondation, un sacre.' },
  { glyph: 'rings', term: 'Le double cercle', line: 'Une capitale, un siège de pouvoir.' },
  { glyph: 'house', term: 'La maison', line: 'Une ville ; son nom se lit de près.' },
]

describe('MapLegend', () => {
  describe('happy path', () => {
    it('lists each sign as a term and its line, in order', () => {
      const { container } = render(<MapLegend entries={ENTRIES} />)
      const terms = [...container.querySelectorAll('dt')].map((term) => term.textContent)
      const lines = [...container.querySelectorAll('dd')].map((line) => line.textContent)
      expect(terms).toEqual(ENTRIES.map((entry) => entry.term))
      expect(lines).toEqual(ENTRIES.map((entry) => entry.line))
      expect(screen.getByText('Épées croisées').closest('dl')).not.toBeNull()
    })
  })

  describe('variants', () => {
    it.each(LEGEND_GLYPHS)('draws the %s glyph in a mark hidden from a screen reader', (glyph) => {
      const { container } = render(<MapLegend entries={[{ glyph, term: 't', line: 'l' }]} />)
      const mark = container.querySelector(`.atlas-legend__mark[data-glyph="${glyph}"]`)
      expect(mark?.getAttribute('aria-hidden')).toBe('true')
      expect(mark?.querySelector('svg')?.childElementCount).toBeGreaterThan(0)
    })
  })

  describe('managed errors', () => {
    // L3: N/A — the entries are the page's, typed; an unknown glyph is refused by the types.
    it('holds only a term and a description in each group, as a description list must', () => {
      const { container } = render(<MapLegend entries={ENTRIES} />)
      for (const group of container.querySelectorAll('dl > div')) {
        expect([...group.children].map((child) => child.tagName)).toEqual(['DT', 'DD'])
      }
    })
  })

  describe('unmanaged errors', () => {
    // L4: N/A — nothing is fetched or read.
    it('reads a term by its words alone, its glyph hidden', () => {
      const { container } = render(<MapLegend entries={ENTRIES.slice(0, 1)} />)
      const term = container.querySelector('dt')
      const visible = [...(term?.children ?? [])].filter(
        (child) => child.getAttribute('aria-hidden') !== 'true'
      )
      expect(visible.map((child) => child.textContent)).toEqual(['Épées croisées'])
    })
  })

  describe('edge cases', () => {
    it('renders an empty list for no entry', () => {
      const { container } = render(<MapLegend entries={[]} />)
      expect(container.querySelector('dl')?.childElementCount).toBe(0)
    })

    it('keeps two entries of one glyph apart', () => {
      const { container } = render(
        <MapLegend
          entries={[
            { glyph: 'house', term: 'Une ville', line: 'a' },
            { glyph: 'house', term: 'Un bourg', line: 'b' },
          ]}
        />
      )
      expect(container.querySelectorAll('dt')).toHaveLength(2)
    })
  })
})
