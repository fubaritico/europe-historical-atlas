import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { TimelineRuler } from './TimelineRuler'

/**
 * A ruler, and what it draws.
 * @param mapYears - the years that have a map
 * @param span - the years it spans
 * @param span.start - its first year
 * @param span.end - its last year
 * @returns its graduations, its written years and its maps' marks
 */
function setup(mapYears: readonly number[], span = { start: 500, end: 1500 }) {
  const { container } = render(<TimelineRuler span={span} mapYears={mapYears} />)
  const all = (selector: string) => [...container.querySelectorAll<HTMLElement>(selector)]
  return {
    root: container.firstElementChild,
    ticks: all('.atlas-timeline-ruler__tick'),
    years: all('.atlas-timeline-ruler__year'),
    maps: all('.atlas-timeline-ruler__map'),
  }
}

describe('TimelineRuler', () => {
  describe('happy path', () => {
    // 500 to 1500: 101 graduations, a decade apart, and the eleven centuries written.
    it('graduates every decade and writes every century', () => {
      const { ticks, years } = setup([1100])
      expect(ticks).toHaveLength(101)
      expect(years.map((year) => year.textContent)).toEqual([
        '500',
        '600',
        '700',
        '800',
        '900',
        '1000',
        '1100',
        '1200',
        '1300',
        '1400',
        '1500',
      ])
    })

    // A lozenge where a year has its map: 500 at the start, 1100 at 60 %.
    it('marks each year that has its map, at its place', () => {
      const { maps } = setup([500, 1100])
      expect(maps.map((mark) => [mark.dataset.year, mark.style.left])).toEqual([
        ['500', '0%'],
        ['1100', '60%'],
      ])
    })
  })

  describe('variants', () => {
    // The eleven centuries' graduations are the long ones.
    it('marks a century’s graduation apart from a decade’s', () => {
      const { ticks } = setup([1100])
      expect(ticks.filter((tick) => tick.dataset.major === 'true')).toHaveLength(11)
    })
  })

  describe('managed errors', () => {
    // L3: N/A — the ruler takes a span the frieze has already worked out, and marks what it is given.
    // No map, no lozenge.
    it('draws no mark when no year has a map', () => {
      expect(setup([]).maps).toHaveLength(0)
    })
  })

  describe('unmanaged errors', () => {
    // L4: N/A — no input but numbers, no async work.
    // Drawing only: a screen reader hears the cursor, not the ruler.
    it('is hidden from a screen reader, the cursor saying the year', () => {
      expect(setup([1100]).root?.getAttribute('aria-hidden')).toBe('true')
    })
  })

  describe('edge cases', () => {
    // A single century: its two ends written, eleven graduations.
    it('draws a span of one century as two written years', () => {
      const { ticks, years } = setup([1100], { start: 1100, end: 1200 })
      expect(ticks).toHaveLength(11)
      expect(years).toHaveLength(2)
    })
  })
})
