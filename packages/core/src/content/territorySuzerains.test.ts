import { describe, expect, it } from 'vitest'

import { territorySuzerains } from './territorySuzerains'

import type { ContentHierarchy, ContentLink } from '../data/contentFormat'
import type { HistoricalDate } from '../time/historicalDate'

/**
 * A date from one year to another.
 * @param from - the first year
 * @param to - the last
 * @returns the interval
 */
const between = (from: number, to: number): HistoricalDate => ({
  kind: 'interval',
  from: { year: from, month: null, day: null, calendar: null, circa: false, margin: null },
  to: { year: to, month: null, day: null, calendar: null, circa: false, margin: null },
})

/**
 * A link between two titles, each named `t<territory>`.
 * @param vassal - the vassal's territory
 * @param suzerain - the suzerain's territory, `null` for a link that answers to no one
 * @param fields - what differs from an effective link of 1090–1110
 * @returns the link
 */
const link = (
  vassal: number,
  suzerain: number | null,
  fields: Partial<ContentLink> = {}
): ContentLink => ({
  id: `${String(vassal)}-${String(suzerain)}`,
  vassal: `t${String(vassal)}`,
  suzerain: suzerain === null ? null : `t${String(suzerain)}`,
  nature: 'effective',
  date: between(1090, 1110),
  lines: [],
  ...fields,
})

/**
 * A hierarchy over territories 1 to 5, a title each, and a title 9 with no territory.
 * @param links - its links
 * @param sovereign - by territory, the dates its title is ticked « souverain » over
 * @returns the hierarchy
 */
const hierarchy = (
  links: ContentLink[],
  sovereign: ReadonlyMap<number, HistoricalDate> = new Map()
): ContentHierarchy => ({
  titles: [
    ...[1, 2, 3, 4, 5].map((id) => {
      const dates = sovereign.get(id)
      return {
        id: `t${String(id)}`,
        name: `titre ${String(id)}`,
        wikidata: null,
        territory: id,
        ...(dates === undefined ? {} : { sovereign: dates }),
      }
    }),
    { id: 't9', name: 'un titre sans territoire', wikidata: null },
  ],
  links,
})

describe('territorySuzerains', () => {
  describe('happy path', () => {
    it('gives each vassal territory the territory its suzerain title holds, at the year', () => {
      const out = territorySuzerains(hierarchy([link(2, 1), link(3, 2)]), 1100)
      expect(out).toEqual(
        new Map([
          [2, [1]],
          [3, [2]],
        ])
      )
    })
  })

  describe('variants', () => {
    it('keeps both suzerains of a vassal the sources divide, never one chosen', () => {
      expect(territorySuzerains(hierarchy([link(3, 2), link(3, 1)]), 1100).get(3)).toEqual([1, 2])
    })

    // REPO-765, the dev, 2026-12-21: the nature of a bond is a bonus — a homage says a dependence
    it('follows a homage when nothing else is read of the vassal', () => {
      expect(
        territorySuzerains(hierarchy([link(2, 1, { nature: 'homage' })]), 1100).get(2)
      ).toEqual([1])
    })

    it('keeps the effective suzerain and leaves the homage out when the year holds both', () => {
      const out = territorySuzerains(
        hierarchy([link(3, 1, { nature: 'homage' }), link(3, 2)]),
        1100
      )
      expect(out.get(3)).toEqual([2])
    })

    it('keeps two homages of the same year as two readings, never one chosen', () => {
      const homages = [link(3, 1, { nature: 'homage' }), link(3, 2, { nature: 'homage' })]
      expect(territorySuzerains(hierarchy(homages), 1100).get(3)).toEqual([1, 2])
    })

    // « si on sait que le territoire est indépendant, il est indépendant » (the dev, 2026-12-21)
    it('sets at the top a territory a link of the year says answers to no one, whatever its homage', () => {
      const out = territorySuzerains(
        hierarchy([link(2, 1, { nature: 'homage' }), link(2, null)]),
        1100
      )
      expect(out.has(2)).toBe(false)
    })

    it('sets at the top a territory whose title is ticked « souverain » over the year, even under an effective link', () => {
      const out = territorySuzerains(
        hierarchy([link(2, 1)], new Map([[2, between(1080, 1120)]])),
        1100
      )
      expect(out.has(2)).toBe(false)
    })

    it('reads a « souverain » that does not cover the year as nothing', () => {
      const out = territorySuzerains(
        hierarchy([link(2, 1)], new Map([[2, between(1200, 1250)]])),
        1100
      )
      expect(out.get(2)).toEqual([1])
    })

    it('gives nothing for a link whose date does not cover the year', () => {
      expect(territorySuzerains(hierarchy([link(2, 1)]), 1200).size).toBe(0)
    })
  })

  describe('managed errors', () => {
    it('gives nothing for a link that says its vassal answers to no one, its only link', () => {
      expect(territorySuzerains(hierarchy([link(2, null)]), 1100).size).toBe(0)
    })
  })

  // L4: N/A — a pure function over an export the reader has already checked (`parseContentLinks`).

  describe('edge cases', () => {
    it('gives nothing for a title without a territory, nor for a link to its own territory', () => {
      const toNowhere: ContentLink = { ...link(2, 1), suzerain: 't9' }
      expect(territorySuzerains(hierarchy([toNowhere, link(4, 4)]), 1100).size).toBe(0)
    })

    it('gives nothing for a base without links — the year 500, 2026-12-16', () => {
      expect(territorySuzerains(hierarchy([]), 500).size).toBe(0)
    })
  })
})
