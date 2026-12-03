import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { CITY_IMPORTANCES } from '@europe-historical-atlas/core/data/cityImportance'
import { cityMarkSvg } from '@europe-historical-atlas/core/data/cityMarks'
import { EVENT_ICONS } from '@europe-historical-atlas/core/data/contentFormat'
import { eventIconSvg } from '@europe-historical-atlas/core/data/eventIcons/flat/eventIconSvg'

import { MapLegend } from './MapLegend'
import { LEGEND_CITY_SCALE } from './utils/signImageUrl'

import type { LegendEntry, LegendSign } from './legendSigns'

/** Four entries: two events' icons, two cities' marks. */
const ENTRIES: readonly LegendEntry[] = [
  { sign: { kind: 'event', icon: 'swords' }, term: 'Une bataille', line: 'Deux armées.' },
  { sign: { kind: 'event', icon: 'tiara' }, term: 'Un concile', line: 'Les évêques réunis.' },
  {
    sign: { kind: 'city', importance: 'capital' },
    term: 'Une capitale',
    line: 'Un siège de pouvoir.',
  },
  {
    sign: { kind: 'city', importance: 'city' },
    term: 'Une ville',
    line: 'Son nom se lit de près.',
  },
]

/**
 * The SVG an entry's image carries.
 * @param container - the legend's rendering
 * @returns the decoded SVG of its first sign
 */
function firstSignSvg(container: HTMLElement): string {
  const src = container.querySelector('.atlas-legend__sign img')?.getAttribute('src') ?? ''
  return decodeURIComponent(src.replace('data:image/svg+xml,', ''))
}

describe('MapLegend', () => {
  describe('happy path', () => {
    it('lists each sign as a term and its line, in order', () => {
      const { container } = render(<MapLegend entries={ENTRIES} />)
      const terms = [...container.querySelectorAll('dt')].map((term) => term.textContent)
      const lines = [...container.querySelectorAll('dd')].map((line) => line.textContent)
      expect(terms).toEqual(ENTRIES.map((entry) => entry.term))
      expect(lines).toEqual(ENTRIES.map((entry) => entry.line))
      expect(screen.getByText('Une bataille').closest('dl')).not.toBeNull()
    })
  })

  describe('variants', () => {
    const SIGNS: readonly LegendSign[] = [
      ...EVENT_ICONS.map((icon): LegendSign => ({ kind: 'event', icon })),
      ...CITY_IMPORTANCES.map((importance): LegendSign => ({ kind: 'city', importance })),
    ]

    it.each(SIGNS)('draws the map’s own %o, hidden from a screen reader', (sign) => {
      const { container } = render(<MapLegend entries={[{ sign, term: 't', line: 'l' }]} />)
      const mark = container.querySelector('.atlas-legend__sign')
      expect(mark?.getAttribute('aria-hidden')).toBe('true')
      expect(mark?.querySelector('img')?.getAttribute('alt')).toBe('')
      expect(firstSignSvg(container)).toMatch(/^<svg [^>]*width="[\d.]+" height="[\d.]+"/)
    })

    it('draws a council as the map does, its tiara, not a glyph of its own', () => {
      const { container } = render(<MapLegend entries={ENTRIES.slice(1, 2)} />)
      expect(firstSignSvg(container)).toBe(eventIconSvg('tiara'))
    })

    it('draws a capital as the map does, larger than on the map', () => {
      const { container } = render(<MapLegend entries={ENTRIES.slice(2, 3)} />)
      expect(firstSignSvg(container)).toBe(cityMarkSvg('capital', LEGEND_CITY_SCALE))
    })
  })

  describe('managed errors', () => {
    // L3: N/A — the entries are the page's, typed; an unknown sign is refused by the types.
    it('holds only a term and a description in each group, as a description list must', () => {
      const { container } = render(<MapLegend entries={ENTRIES} />)
      for (const group of container.querySelectorAll('dl > div')) {
        expect([...group.children].map((child) => child.tagName)).toEqual(['DT', 'DD'])
      }
    })
  })

  describe('unmanaged errors', () => {
    // L4: N/A — nothing is fetched or read.
    it('reads a term by its words alone, its sign hidden', () => {
      const { container } = render(<MapLegend entries={ENTRIES.slice(0, 1)} />)
      const term = container.querySelector('dt')
      const visible = [...(term?.children ?? [])].filter(
        (child) => child.getAttribute('aria-hidden') !== 'true'
      )
      expect(visible.map((child) => child.textContent)).toEqual(['Une bataille'])
    })
  })

  describe('edge cases', () => {
    it('renders an empty list for no entry', () => {
      const { container } = render(<MapLegend entries={[]} />)
      expect(container.querySelector('dl')?.childElementCount).toBe(0)
    })

    it('keeps two entries of one sign apart', () => {
      const city: LegendSign = { kind: 'city', importance: 'city' }
      const { container } = render(
        <MapLegend
          entries={[
            { sign: city, term: 'Une ville', line: 'a' },
            { sign: city, term: 'Un bourg', line: 'b' },
          ]}
        />
      )
      expect(container.querySelectorAll('dt')).toHaveLength(2)
    })
  })
})
