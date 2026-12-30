import { describe, expect, it, vi } from 'vitest'

import { projectRegions } from '../data/regionSource'
import { authoredRegionColours } from '../data/territoryColours'
import { franceAndAquitaine } from '../data/testing/authoredYearFixture'
import { TWO_OVERLAPPING, squaresDocument } from '../data/testing/overlapFixtures'
import { toRegionPayload } from '../data/toRegionPayload'
import { saveYearDocument } from '../data/yearDocument'

import { BAKED_OVERLAPS_VERSION, overlapsKey } from './bakedOverlaps'
import { settleAuthoredYear } from './settleYear'

import type { BakedOverlaps } from './bakedOverlaps'
import type { SettleRequest } from './settleYear'
import type { AuthoredYear } from '../data/yearFormat'

const BBOX = { west: -10, south: 35, east: 10, north: 60 }
const PALETTE: [string, ...string[]] = ['#aa0000', '#00aa00', '#0000aa']

/**
 * The request for a year, its regions read as the atlas reads them.
 * @param year - the year
 * @returns the request
 */
function requestFor(year: AuthoredYear): SettleRequest {
  const regions = projectRegions(toRegionPayload(year, BBOX)).regions
  return { year, bbox: BBOX, regions, palette: PALETTE }
}

/**
 * France and Aquitaine, Aquitaine made a tribe.
 * @returns the year
 */
function withTribe(): AuthoredYear {
  const year = franceAndAquitaine()
  const aquitaine = year.registry.territories.find((territory) => territory.id === 'aquitaine')
  if (aquitaine) {
    aquitaine.rank = 'tribe'
    aquitaine.suzerain = null
  }
  return year
}

/**
 * The style the settling marks Aquitaine with, made a people of a rank.
 * @param rank - the people's rank
 * @returns its style, `unmarked` for a confederation's band, `no tribe` when none is settled
 */
function styleAs(rank: string): string {
  const year = withTribe()
  const aquitaine = year.registry.territories.find((territory) => territory.id === 'aquitaine')
  if (aquitaine) aquitaine.rank = rank
  const [tribe] = settleAuthoredYear(requestFor(year), null).tribes
  return tribe === undefined ? 'no tribe' : (tribe.style ?? 'unmarked')
}

// ATLAS-333: the settling moved from the atlas's loading/yearBorders to core, so the worker can run it. The atlas's
// suite (yearBorders.test.ts) still walks its cases through settleYearBorders; this one holds what the worker returns.
describe('settleAuthoredYear', () => {
  describe('happy path', () => {
    it('ends on each region’s own colour, the vassal in its suzerain’s from afar', () => {
      const request = requestFor(franceAndAquitaine())
      const settled = settleAuthoredYear(request, null)
      const own = authoredRegionColours(request.year, request.regions, PALETTE)
      const france = request.regions.findIndex((region) => region.territoryId === 'fr-couronne')
      expect(settled.homageDepth).toBe(1)
      expect(settled.tints).toEqual(own)
      expect(settled.tintLevels).toEqual([own.map(() => own[france]), own])
    })

    // ATLAS-398: the vassal's region carries its depth, for the band's reveal; the sovereign's none.
    it('gives the vassal’s region its depth of homage for the band, the sovereign’s nought', () => {
      const request = requestFor(franceAndAquitaine())
      const settled = settleAuthoredYear(request, null)
      expect(settled.bandDepths).toEqual(
        request.regions.map((region) => (region.territoryId === 'aquitaine' ? 1 : 0))
      )
    })

    // ATLAS-828: from afar a vassal that is a tribe is in its suzerain's colour, as any vassal; then it is left to the
    // tribe layer. Mutation: the tint dropped at every level, the hole the dev saw round Moscow's tribes.
    it('fills a vassal that is a tribe in its suzerain’s colour from afar, then leaves it to its own drawing', () => {
      const year = franceAndAquitaine()
      const aquitaine = year.registry.territories.find((territory) => territory.id === 'aquitaine')
      if (aquitaine) aquitaine.rank = 'tribe'
      const request = requestFor(year)
      const settled = settleAuthoredYear(request, null)
      const at = (id: string): number =>
        request.regions.findIndex(({ territoryId }) => territoryId === id)
      expect(settled.tintLevels.map((level) => level[at('aquitaine')])).toEqual([
        settled.tints[at('fr-couronne')],
        null,
      ])
      expect(settled.tribes.map(({ territory, shownFrom }) => [territory, shownFrom])).toEqual([
        ['aquitaine', 1],
      ])
      expect(settled.bandDepths[at('aquitaine')]).toBe(1)
    })

    // The dev, 2026-12-29, on the Khazars: from afar « tout est ensemble », close up « séparé … avec chacun son style ».
    it('draws a people and its vassal people as one ground from afar, then each apart in its own style', () => {
      const year = franceAndAquitaine()
      const [france, aquitaine] = year.registry.territories
      if (france) Object.assign(france, { rank: 'confederation', colour: '#b08f4c' })
      if (aquitaine) Object.assign(aquitaine, { rank: 'tribe', colour: '#a07040' })
      // Two triangles of the square, side by side: together, the square.
      year.territories.claims = [
        { territory: 'aquitaine', rings: [[0, 1, 2]] },
        { territory: 'fr-couronne', rings: [[0, 2, 3]] },
      ]
      const { tribes } = settleAuthoredYear(requestFor(year), null)
      expect(tribes.map(({ rings: _, ...drawn }) => drawn)).toEqual([
        { territory: 'fr-couronne', colour: '#b08f4c', shownUntil: 1 },
        { territory: 'fr-couronne', colour: '#b08f4c', shownFrom: 1 },
        { territory: 'aquitaine', colour: '#a07040', style: 'margin', shownFrom: 1 },
      ])
      // The limit between them is gone: four corners, the ring closed on its first.
      expect(tribes[0]?.rings.map((ring) => ring.length)).toEqual([5])
    })

    it('draws the borders from the anchors, each group with its pattern and level', () => {
      const settled = settleAuthoredYear(requestFor(franceAndAquitaine()), null)
      expect(settled.borders.between.length).toBeGreaterThan(0)
      for (const group of settled.borders.between) {
        const key = `${String(group.pair[0])}:${String(group.pair[1])}`
        expect([settled.patterns.has(key), settled.levels.has(key)]).toEqual([true, true])
      }
    })
  })

  describe('variants', () => {
    it('leaves a tribe unfilled at every level, its ground apart in its colour', () => {
      const request = requestFor(withTribe())
      const settled = settleAuthoredYear(request, null)
      const tribe = request.regions.findIndex((region) => region.territoryId === 'aquitaine')
      expect(settled.tintLevels.map((level) => level[tribe])).toEqual(
        settled.tintLevels.map(() => null)
      )
      expect(settled.tribes.map(({ territory }) => territory)).toEqual(['aquitaine'])
      expect(settled.tribes[0]).not.toHaveProperty('shownFrom')
      expect(settled.tribes[0]?.colour).toMatch(/^#[0-9a-f]{6}$/i)
    })

    // CARTO-439, CARTO-447: each people's style is marked for the atlas's shader; a confederation carries no mark.
    it('marks an outlined tribe and a tribe for the atlas, and leaves a confederation unmarked', () => {
      expect(['tribe_outlined', 'tribe', 'confederation', 'distant'].map(styleAs)).toEqual([
        'outlined',
        'margin',
        'unmarked',
        'distant',
      ])
    })

    // CARTO-445: an uncoloured tribe is drawn with its borders only — no band, and no error said for its missing colour.
    it('draws no band for an uncoloured tribe, and says nothing', () => {
      const year = withTribe()
      const aquitaine = year.registry.territories.find((territory) => territory.id === 'aquitaine')
      if (aquitaine) aquitaine.colour = 'none'
      const error = vi.spyOn(console, 'error').mockImplementation(() => undefined)
      const settled = settleAuthoredYear(requestFor(year), null)
      expect([settled.tribes, error.mock.calls]).toEqual([[], []])
      error.mockRestore()
    })

    it('leaves an uncoloured sovereign unfilled at every level', () => {
      const year = franceAndAquitaine()
      const france = year.registry.territories.find((territory) => territory.id === 'fr-couronne')
      if (france) france.colour = 'none'
      const request = requestFor(year)
      const at = request.regions.findIndex((region) => region.territoryId === 'fr-couronne')
      const settled = settleAuthoredYear(request, null)
      expect(settled.tintLevels.map((level) => level[at])).toEqual(
        settled.tintLevels.map(() => null)
      )
    })

    it('has no tribe in a year without one', () => {
      expect(settleAuthoredYear(requestFor(franceAndAquitaine()), null).tribes).toEqual([])
    })
  })

  describe('managed errors', () => {
    it('says a border it cannot draw yet where it is told, never on its own', () => {
      const warn = vi.fn()
      settleAuthoredYear(requestFor(franceAndAquitaine()), null, warn)
      // Nothing undrawable in this year: the report goes nowhere else either.
      expect(warn).not.toHaveBeenCalled()
    })
  })

  describe('edge cases', () => {
    it('settles a year with no claim to no line and no tint', () => {
      const year = franceAndAquitaine()
      year.territories.claims = []
      const settled = settleAuthoredYear({ ...requestFor(year), regions: [] }, null)
      expect([settled.borders, settled.tints, settled.tribes]).toEqual([
        { between: [], frontier: [] },
        [],
        [],
      ])
    })
  })

  // ATLAS-399: the overlaps, in their territories' colours, for the hatching.
  describe('overlaps', () => {
    it('hands test1 and test2’s shared band to hatch, in their colours, nothing refused', () => {
      const year = { year: 1100, ...saveYearDocument(squaresDocument(TWO_OVERLAPPING)) }
      const settled = settleAuthoredYear(requestFor(year), null)
      expect([
        settled.hatches.map(({ territories }) => territories),
        settled.hatches[0]?.colours[0],
        settled.hatchRefusals,
      ]).toEqual([[['test1', 'test2']], { r: 0xff, g: 0x20, b: 0x00 }, []])
    })

    it('takes the build’s overlaps under the year’s own key, rather than computing them', () => {
      const year = { year: 1100, ...saveYearDocument(squaresDocument(TWO_OVERLAPPING)) }
      const given = { pieces: [], refused: [{ a: 'test1', b: 'test2', reason: 'from the build' }] }
      const baked: BakedOverlaps = {
        version: BAKED_OVERLAPS_VERSION,
        key: overlapsKey(year),
        overlaps: given,
      }
      const settled = settleAuthoredYear({ ...requestFor(year), baked }, null)
      expect([settled.hatches, settled.hatchRefusals, settled.overlapsFrom]).toEqual([
        [],
        given.refused,
        'build',
      ])
    })

    it('computes them again when the build’s file is for another version of the year', () => {
      const year = { year: 1100, ...saveYearDocument(squaresDocument(TWO_OVERLAPPING)) }
      const baked: BakedOverlaps = {
        version: BAKED_OVERLAPS_VERSION,
        key: 'another',
        overlaps: { pieces: [], refused: [] },
      }
      const settled = settleAuthoredYear({ ...requestFor(year), baked }, null)
      expect([settled.hatches.length, settled.overlapsFrom]).toEqual([1, 'computed'])
    })

    it('hatches nothing between a vassal and its suzerain', () => {
      expect(settleAuthoredYear(requestFor(franceAndAquitaine()), null).hatches).toEqual([])
    })
  })

  // L4: N/A — nothing is awaited or caught; a malformed year was refused when it was read.
})
