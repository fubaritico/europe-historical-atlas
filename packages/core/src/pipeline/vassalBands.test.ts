import { describe, expect, it } from 'vitest'

import { BAND_REACH_KM } from '../data/vassalBand'
import { signedDistanceField } from '../geo/signedDistance'

import { fillTriangles } from './fillTriangles'
import { indexFill } from './indexFill'
import { cutYearFills, measureVassalBands, vassalBandCut } from './vassalBands'

import type { IndexedFill } from './indexFill'
import type { YearPolity } from '../data/yearFormat'

const BOUNDS = { west: 0, south: 40, east: 10, north: 50 }
const BAND = { bounds: BOUNDS, reachKm: 20 }
const GRID = { segX: 16, segY: 16 }

/**
 * A square of the grid.
 * @param u0 - its western edge
 * @param v0 - its northern edge
 * @param side - its side
 * @returns its ring
 */
function square(u0: number, v0: number, side: number): { u: number; v: number }[] {
  return [
    { u: u0, v: v0 },
    { u: u0 + side, v: v0 },
    { u: u0 + side, v: v0 + side },
    { u: u0, v: v0 + side },
  ]
}

/**
 * The index of a fill's vertex on `u`, near `v`.
 * @param fill - the fill
 * @param u - the vertex's `u`, to a millionth
 * @param v - its `v`, to a twentieth
 * @returns the first such vertex's index
 * @throws when the fill has none — the test's geometry is broken
 */
function vertexNear(fill: IndexedFill | undefined, u: number, v: number): number {
  const count = (fill?.vertices.length ?? 0) / 2
  for (let k = 0; k < count; k++) {
    if (
      Math.abs((fill?.vertices[2 * k] ?? 0) - u) < 1e-6 &&
      Math.abs((fill?.vertices[2 * k + 1] ?? 0) - v) < 0.05
    )
      return k
  }
  throw new Error('test: no vertex on the shared limit')
}

const SOVEREIGN = { rings: [square(0.1, 0.1, 0.4)] }
const VASSAL = { rings: [square(0.5, 0.1, 0.4)], banded: true }

const REGISTRY: Pick<YearPolity, 'id' | 'suzerain' | 'rank'>[] = [
  { id: 'crown', suzerain: null, rank: 'kingdom' },
  { id: 'duchy', suzerain: 'crown', rank: 'duchy' },
  { id: 'people', suzerain: 'crown', rank: 'tribe' },
  { id: 'county', suzerain: 'duchy', rank: 'county' },
]

describe('vassalBands', () => {
  // The dev, 2026-11-09: from afar France is one block — its vassals measured with it against the realm's frontier.
  // ATLAS-603: at each display level, the regions wearing one colour are measured against their union.
  describe('a group of several regions', () => {
    it('measures the king and his vassal at level 0 against their union: their shared limit is deep inside it', () => {
      // The two squares share the limit u = 0.5; a vertex on it lies on each one's own outline, deep in the realm's.
      const king = { ...SOVEREIGN, banded: true, groups: ['crown', 'crown'] }
      const duchy = { ...VASSAL, groups: ['crown', 'duchy'] }
      const [, vassal] = cutYearFills([king, duchy], GRID, BAND)
      const k = vertexNear(vassal, 0.5, 0.3)
      expect([
        (vassal?.levelKm?.[0]?.[k] ?? 0) < -10,
        Math.abs(vassal?.levelKm?.[1]?.[k] ?? 99) < 1,
      ]).toEqual([true, true])
    })

    it('measures a polity alone in its group against its own outline at every level', () => {
      const [alone] = cutYearFills([{ ...SOVEREIGN, banded: true, groups: ['crown'] }], GRID, BAND)
      const distance = signedDistanceField(SOVEREIGN.rings, BOUNDS, BAND.reachKm)
      const own = alone?.levelKm?.[0]
      expect([alone?.levelKm?.length, own?.[0]]).toEqual([
        1,
        Math.fround(distance(alone?.vertices[0] ?? Number.NaN, alone?.vertices[1] ?? Number.NaN)),
      ])
    })

    // Germany in 1200: two duchies of one kingdom, the kingdom under an empire. At level 1 they wear the kingdom's colour.
    it('measures two duchies sharing their level-1 group against their union there, and against their own outline at level 2', () => {
      const empire = {
        rings: [square(0.1, 0.55, 0.3)],
        banded: true,
        groups: ['empire', 'empire', 'empire'],
      }
      const west = {
        rings: [square(0.1, 0.1, 0.4)],
        banded: true,
        groups: ['empire', 'kingdom', 'west'],
      }
      const east = {
        rings: [square(0.5, 0.1, 0.4)],
        banded: true,
        groups: ['empire', 'kingdom', 'east'],
      }
      const [, duchy] = cutYearFills([empire, west, east], GRID, BAND)
      const k = vertexNear(duchy, 0.5, 0.3)
      expect([
        (duchy?.levelKm?.[1]?.[k] ?? 0) < -10,
        Math.abs(duchy?.levelKm?.[2]?.[k] ?? 99) < 1,
      ]).toEqual([true, true])
    })

    // The vertices are what costs (1200: 6.7 s when each level was measured): a field met at every level is measured once.
    it('gives a region whose groups name itself at every level the same Float32Array at each level', () => {
      const region = { ...SOVEREIGN, banded: true, groups: ['crown', 'crown', 'crown'] }
      const other = { ...VASSAL, groups: ['duchy', 'duchy', 'duchy'] }
      const [crown] = cutYearFills([region, other], GRID, BAND)
      const levels = crown?.levelKm ?? []
      expect([levels.length, levels[1] === levels[0], levels[2] === levels[0]]).toEqual([
        3,
        true,
        true,
      ])
    })
  })

  describe('happy path', () => {
    it('measures each of a vassal’s vertices against its own outline, as the signed distance does', () => {
      const [, vassal] = cutYearFills([SOVEREIGN, VASSAL], GRID, BAND)
      const distance = signedDistanceField(VASSAL.rings, BOUNDS, BAND.reachKm)
      const bandKm = vassal?.levelKm?.[0]
      expect(bandKm?.length).toBe((vassal?.vertices.length ?? 0) / 2)
      bandKm?.forEach((km, vertex) => {
        const u = vassal?.vertices[2 * vertex] ?? Number.NaN
        const v = vassal?.vertices[2 * vertex + 1] ?? Number.NaN
        expect(km).toBeCloseTo(distance(u, v), 3)
      })
    })
  })

  describe('variants', () => {
    // Mutation: a cut that bands every region whose polity has a suzerain bands the tribe too, which keeps its own band.
    // The dev's trial, 2026-11-09: the sovereigns banded too.
    it('bands the sovereign and the vassal, never the tribe or a region of no polity', () => {
      const rings = SOVEREIGN.rings
      const cut = vassalBandCut(
        [
          { rings, polityId: 'crown' },
          { rings, polityId: 'duchy' },
          { rings, polityId: 'people' },
          { rings },
        ],
        REGISTRY,
        BOUNDS
      )
      expect(cut.regions).toEqual([
        { rings, banded: true, groups: ['crown', 'crown', 'crown'] },
        { rings, banded: true, groups: ['crown', 'duchy', 'duchy'] },
        { rings },
        { rings },
      ])
    })

    it('gives a sovereign its own id at every level, and a sub-vassal its root, its suzerain and itself', () => {
      const rings = SOVEREIGN.rings
      const cut = vassalBandCut(
        [
          { rings, polityId: 'crown' },
          { rings, polityId: 'county' },
        ],
        REGISTRY,
        BOUNDS
      )
      expect(cut.regions.map(({ groups }) => groups)).toEqual([
        ['crown', 'crown', 'crown'],
        ['crown', 'duchy', 'county'],
      ])
    })

    it('measures the band in the year’s frame, as deep as the widest band’s reach', () => {
      const { band } = vassalBandCut([], REGISTRY, BOUNDS)
      expect(band).toEqual({ bounds: BOUNDS, reachKm: BAND_REACH_KM })
    })

    // The cut measures what it is told to: the choice of who is banded is `vassalBandCut`'s (above).
    it('leaves a region not flagged banded as it came, unmeasured', () => {
      const [sovereign] = cutYearFills([SOVEREIGN, VASSAL], GRID, BAND)
      expect(sovereign?.levelKm).toBeUndefined()
    })

    it('measures nobody without a band, and cuts the same triangles', () => {
      const cut = cutYearFills([SOVEREIGN, VASSAL], GRID, null)
      expect(cut.every((fill) => fill.levelKm === undefined)).toBe(true)
      expect(cut).toEqual(fillTriangles([SOVEREIGN, VASSAL], GRID).map((fill) => indexFill(fill)))
    })

    it('reaches no deeper than the reach, and no point of the vassal lies outside it', () => {
      const [, vassal] = cutYearFills([SOVEREIGN, VASSAL], GRID, BAND)
      const own = vassal?.levelKm?.[0] ?? new Float32Array(0)
      for (const km of own) {
        expect(km).toBeGreaterThanOrEqual(-BAND.reachKm)
        expect(km).toBeLessThan(1e-3)
      }
      // The square is ~300 km across: its heart lies deeper than the reach.
      expect(Math.min(...own)).toBe(-BAND.reachKm)
    })
  })

  describe('managed errors', () => {
    it('refuses fills and regions that do not pair up — the cut’s contract broken', () => {
      const fills = cutYearFills([SOVEREIGN], GRID, null)
      expect(() => measureVassalBands(fills, [SOVEREIGN, VASSAL], BAND)).toThrow(
        /1 fills for 2 regions/
      )
    })
  })

  describe('unmanaged errors', () => {
    it('throws on a reach that is not a positive number, as the signed distance refuses it', () => {
      expect(() => cutYearFills([VASSAL], GRID, { bounds: BOUNDS, reachKm: 0 })).toThrow(/reach/)
    })
  })

  describe('edge cases', () => {
    it('gives a vassal with no triangle an empty measure', () => {
      const tiny = { rings: [square(0.5, 0.5, 1e-6)], banded: true }
      const [fill] = cutYearFills([tiny], GRID, BAND)
      expect(fill?.vertices).toHaveLength(0)
      expect(fill?.levelKm).toEqual([new Float32Array(0)])
    })
  })
})
