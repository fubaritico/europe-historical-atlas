import { describe, expect, it, vi } from 'vitest'

import { HATCH_MAX_COLOURS } from '../data/hatchStripes'
import { homageLevels } from '../data/homageLevels'

import { hatchBuffers, hatchGroups } from './hatchBuffers'

import type { OverlapHatch } from '../data/overlapHatches'

// ATLAS-399: the hatches cut on the relief like fills, each vertex with its piece's colours and their count.

const RED = { r: 255, g: 0, b: 0 }
const BLUE = { r: 0, g: 0, b: 255 }
const GREEN = { r: 0, g: 255, b: 0 }

/**
 * A square piece in `(u, v)`.
 * @param from - its north-west corner, on both axes
 * @param to - its south-east corner
 * @param colours - its territories' colours
 * @param bandDepth - its vassal's depth of homage, `0` for none
 * @returns the piece
 */
function piece(
  from: number,
  to: number,
  colours: OverlapHatch['colours'],
  bandDepth = 0
): OverlapHatch {
  return {
    territories: colours.map((_, k) => `p${String(k)}`),
    bandDepth,
    colours,
    rings: [
      [
        { u: from, v: from },
        { u: to, v: from },
        { u: to, v: to },
        { u: from, v: to },
      ],
    ],
  }
}

/** A 4 × 4 relief, flat at height 2, on a 10 × 10 plane. */
const SURFACE = {
  grid: { segX: 4, segY: 4 },
  nodes: { array: new Float32Array(25).fill(2), stride: 1, offset: 0 },
  worldWidth: 10,
  worldDepth: 10,
}

/**
 * Half of a square, west or east of the limit `u = 0.5`.
 * @param territories - who contests it
 * @param west - its west side
 * @param east - its east side
 * @returns the piece
 */
const half = (territories: string[], west: number, east: number): OverlapHatch => ({
  territories,
  bandDepth: 1,
  colours: [RED, BLUE],
  rings: [
    [
      { u: west, v: 0.25 },
      { u: east, v: 0.25 },
      { u: east, v: 0.75 },
      { u: west, v: 0.75 },
    ],
  ],
})

describe('hatchBuffers', () => {
  describe('happy path', () => {
    it('lays a red and blue piece at the relief’s height, each vertex red first, blue second, two colours', () => {
      const { positions, colours, counts } = hatchBuffers(
        [piece(0.25, 0.75, [RED, BLUE])],
        SURFACE,
        vi.fn(),
        null
      )
      const ys = new Set(positions.filter((_, k) => k % 3 === 1))
      expect([
        ys,
        Array.from(colours[0]?.slice(0, 3) ?? []),
        Array.from(colours[1]?.slice(0, 3) ?? []),
        new Set(counts),
      ]).toEqual([new Set([2]), [255, 0, 0], [0, 0, 255], new Set([2])])
    })
  })

  describe('variants', () => {
    it('gives each piece its own colours and count, in order', () => {
      const { colours, counts } = hatchBuffers(
        [piece(0, 0.25, [RED, BLUE]), piece(0.5, 0.75, [GREEN, RED, BLUE])],
        SURFACE,
        vi.fn(),
        null
      )
      const last = counts.length - 1
      expect([counts[0], counts[last], colours[2]?.[3 * last + 2]]).toEqual([2, 3, 255])
    })
  })

  // CORE-486: a territory with no fill lays an empty stripe — its colour and presence at nought, the other's painted.
  describe('an empty stripe', () => {
    it('marks a painted stripe present and an empty one absent, on every vertex of its piece', () => {
      const { presence, colours } = hatchBuffers(
        [piece(0.25, 0.75, [null, BLUE])],
        SURFACE,
        vi.fn(),
        null
      )
      const vertices = presence.length / HATCH_MAX_COLOURS
      const of = (k: number): Set<number> =>
        new Set(
          Array.from({ length: vertices }, (_, v) => presence[HATCH_MAX_COLOURS * v + k] ?? -1)
        )
      expect([of(0), of(1), of(2), new Set(colours[0])]).toEqual([
        new Set([0]),
        new Set([255]),
        new Set([0]),
        new Set([0]),
      ])
    })

    it('marks every stripe of a piece of colours present', () => {
      const { presence } = hatchBuffers([piece(0.25, 0.75, [RED, BLUE])], SURFACE, vi.fn(), null)
      expect([presence[0], presence[1], presence[2]]).toEqual([255, 255, 0])
    })
  })

  describe('a contested vassal', () => {
    const BAND = {
      bounds: { west: 0, south: 40, east: 10, north: 50 },
      reachKm: 30,
      homage: homageLevels([
        { id: 'p0', suzerain: null },
        { id: 'p1', suzerain: null },
      ]),
    }

    it('measures a vassal’s piece for its band, its vertices at its depth, some inside its edge', () => {
      const { bandDepth, bandKm } = hatchBuffers(
        [piece(0.25, 0.75, [RED, BLUE], 1)],
        SURFACE,
        vi.fn(),
        BAND
      )
      expect([new Set(bandDepth), bandKm[0]?.some((km) => km < 0)]).toEqual([new Set([1]), true])
    })

    it('measures a piece of sovereigns too, at depth nought — the sovereigns’ band', () => {
      const { bandDepth, bandKm } = hatchBuffers(
        [piece(0.25, 0.75, [RED, BLUE])],
        SURFACE,
        vi.fn(),
        BAND
      )
      expect([new Set(bandDepth), bandKm[0]?.some((km) => km < 0)]).toEqual([new Set([0]), true])
    })
  })

  // The dev, 2026-12-28, on Severia in 1500: Lithuania's lands held by Moscow kept their limits from afar, each piece
  // banded along its own outline whatever the zoom.
  describe('the lands of one suzerain contested by one territory', () => {
    const HOMAGE = homageLevels([
      { id: 'moscow', suzerain: null },
      { id: 'lithuania', suzerain: null },
      { id: 'bryansk', suzerain: 'lithuania' },
      { id: 'chernigov', suzerain: 'lithuania' },
    ])
    const BAND = {
      bounds: { west: 0, south: 40, east: 10, north: 50 },
      reachKm: 30,
      homage: HOMAGE,
    }

    /**
     * The distances, at each level, of the vertices at the middle of the limit the two halves share.
     * @param hatches - the two halves
     * @returns one set of distances per level, km, rounded
     */
    const onTheLimit = (hatches: OverlapHatch[]): Set<number>[] => {
      const { positions, bandKm } = hatchBuffers(hatches, SURFACE, vi.fn(), BAND)
      return bandKm.map(
        (level) =>
          new Set(
            Array.from(level).flatMap((km, vertex) =>
              Math.abs(positions[3 * vertex] ?? 1) < 1e-6 &&
              Math.abs(positions[3 * vertex + 2] ?? 1) < 1e-6
                ? [Math.abs(Math.round(km))]
                : []
            )
          )
      )
    }

    it('has no edge between them from afar, and one once the vassals are shown', () => {
      const levels = onTheLimit([
        half(['moscow', 'bryansk'], 0.25, 0.5),
        half(['chernigov', 'moscow'], 0.5, 0.75),
      ])
      // Deep inside the two together at level 0 — the reach; on the edge of each at level 1.
      expect(levels).toEqual([new Set([30]), new Set([0])])
    })

    it('keeps the edge from afar between grounds two different pairs contest', () => {
      const levels = onTheLimit([
        half(['moscow', 'bryansk'], 0.25, 0.5),
        half(['lithuania', 'chernigov'], 0.5, 0.75),
      ])
      expect(levels[0]).toEqual(new Set([0]))
    })

    it('names who contests a piece at each level, whatever the order of its territories', () => {
      expect([
        hatchGroups(['moscow', 'bryansk'], HOMAGE)[0] ===
          hatchGroups(['chernigov', 'moscow'], HOMAGE)[0],
        hatchGroups(['moscow', 'bryansk'], HOMAGE)[1] ===
          hatchGroups(['chernigov', 'moscow'], HOMAGE)[1],
      ]).toEqual([true, false])
    })
  })

  describe('managed errors', () => {
    it('stripes the first four of a piece of five and says it', () => {
      const warn = vi.fn()
      const { counts } = hatchBuffers(
        [piece(0.25, 0.75, [RED, BLUE, GREEN, RED, BLUE])],
        SURFACE,
        warn,
        null
      )
      expect([new Set(counts), warn.mock.calls.length]).toEqual([new Set([HATCH_MAX_COLOURS]), 1])
    })
  })

  describe('unmanaged errors', () => {
    it('holds one colour and one count per vertex laid, the last piece’s on its own vertices', () => {
      const { positions, colours, counts } = hatchBuffers(
        [piece(0, 0.25, [RED, BLUE]), piece(0.5, 0.75, [GREEN, RED, BLUE])],
        SURFACE,
        vi.fn(),
        null
      )
      const vertices = positions.length / 3
      expect([counts.length, colours.map((bytes) => bytes.length / 3)]).toEqual([
        vertices,
        [vertices, vertices, vertices, vertices],
      ])
    })
  })

  describe('edge cases', () => {
    it('lays nothing for a year without an overlap', () => {
      const { positions, indices, counts } = hatchBuffers([], SURFACE, vi.fn(), null)
      expect([positions.length, indices.length, counts.length]).toEqual([0, 0, 0])
    })

    it('holds the four colour buffers whatever the count, the unused ones left black', () => {
      const { colours } = hatchBuffers([piece(0.25, 0.75, [RED, BLUE])], SURFACE, vi.fn(), null)
      expect([colours.length, colours[3]?.every((byte) => byte === 0)]).toEqual([
        HATCH_MAX_COLOURS,
        true,
      ])
    })
  })
})
