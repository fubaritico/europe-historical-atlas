import { describe, expect, it } from 'vitest'

import {
  addOverlap,
  isOverlapPair,
  overlapCandidates,
  pairOverlap,
  suzerainsOf,
  territoryShape,
} from './overlaps'
import { createYearDocument } from './yearDocument'

import type { Overlap, TerritoryShape } from './overlaps'
import type { YearDocument } from './yearDocument'
import type { YearTerritory } from './yearFormat'
import type { MultiPolygon } from 'polygon-clipping'

/** A territory's identity the tests copy, renaming it — data/ reads nothing of the editor's fixtures. */
const IDENTITY: YearTerritory = {
  id: 'aquitaine',
  name: 'Duché d’Aquitaine',
  rank: 'duchy',
  status: 'country',
  suzerain: 'fr-couronne',
  existsFrom: 1058,
  existsTo: null,
  colour: null,
  wikidata: null,
}

// CARTO-364 — the dev, 2026-11-06: an outline spilling over another's makes a hatched zone in the colours of both;
// four over one another, four — "it must be computed that way".

/**
 * A square of anchors added to a document, claimed by a territory.
 * @param document - the document to add it to
 * @param territory - who claims it
 * @param west - its west edge, in degrees
 * @param south - its south edge
 * @param side - its side
 * @param suzerain - the territory's suzerain, if any
 */
function square(
  document: YearDocument,
  territory: string,
  [west, south, side]: [number, number, number],
  suzerain: string | null = null
): void {
  const from = document.anchors.length
  document.anchors.push(
    [west, south],
    [west + side, south],
    [west + side, south + side],
    [west, south + side]
  )
  document.anchorSource.push(0, 0, 0, 0)
  document.territories.push({ ...IDENTITY, id: territory, name: territory, suzerain })
  document.claims.push({ territory, rings: [[from, from + 1, from + 2, from + 3]] })
}

/**
 * The area of a ground, in square degrees.
 * @param shape - the ground
 * @returns its area
 */
function areaOf(shape: MultiPolygon): number {
  let total = 0
  for (const polygon of shape) {
    for (const [k, ring] of polygon.entries()) {
      let twice = 0
      for (const [i, [x1, y1]] of ring.entries()) {
        const [x2, y2] = ring[(i + 1) % ring.length] ?? [x1, y1]
        twice += x1 * y2 - x2 * y1
      }
      total += (k === 0 ? 1 : -1) * Math.abs(twice / 2)
    }
  }
  return total
}

/**
 * Every territory's shape, in the order of the registry.
 * @param document - the document
 * @returns the shapes of the territories that enclose something
 */
function shapesOf(document: YearDocument): TerritoryShape[] {
  return document.territories.flatMap((territory) => {
    const shape = territoryShape(document, territory.id)
    return shape === null ? [] : [shape]
  })
}

/**
 * Every overlap of a document, cut into pieces.
 * @param document - the document
 * @returns the pieces
 */
function overlapsOf(document: YearDocument): Overlap[] {
  let pieces: Overlap[] = []
  for (const [a, b] of overlapCandidates(document, shapesOf(document))) {
    const area = pairOverlap(a, b)
    if (area.length > 0)
      pieces = addOverlap(document, pieces, { territories: [a.territory, b.territory], area })
  }
  return pieces
}

describe('overlaps', () => {
  describe('happy path', () => {
    it('finds the ground two neighbours both cover, with both of them', () => {
      const document = createYearDocument(1100)
      square(document, 'france', [0, 0, 2])
      square(document, 'empire', [1, 0, 2])

      const pieces = overlapsOf(document)

      expect(pieces.map((piece) => piece.territories)).toEqual([['france', 'empire']])
      expect(areaOf(pieces[0]?.area ?? [])).toBeCloseTo(2)
    })

    it('gives three territories over one ground as one piece of three', () => {
      const document = createYearDocument(1100)
      square(document, 'a', [0, 0, 2])
      square(document, 'b', [1, 0, 2])
      square(document, 'c', [1, 1, 2])

      const triple = overlapsOf(document).filter((piece) => piece.territories.length === 3)

      expect(triple.map((piece) => [...piece.territories].sort())).toEqual([['a', 'b', 'c']])
      expect(areaOf(triple[0]?.area ?? [])).toBeCloseTo(1)
    })

    it('gives four territories over one ground as one piece of four', () => {
      const document = createYearDocument(1100)
      for (const id of ['a', 'b', 'c', 'd']) square(document, id, [0, 0, 1])

      expect(overlapsOf(document).map((piece) => [...piece.territories].sort())).toEqual([
        ['a', 'b', 'c', 'd'],
      ])
    })
  })

  describe('variants', () => {
    it('finds nothing between neighbours that only touch', () => {
      const document = createYearDocument(1100)
      square(document, 'france', [0, 0, 1])
      square(document, 'empire', [1, 0, 1])

      expect(overlapsOf(document)).toEqual([])
    })

    it('reads a vassal inside its suzerain as a hierarchical tie, not as an overlap', () => {
      const document = createYearDocument(1100)
      square(document, 'france', [0, 0, 4])
      square(document, 'aquitaine', [1, 1, 1], 'france')

      expect(overlapsOf(document)).toEqual([])
    })

    it('reads a vassal of a vassal inside the kingdom above both as a hierarchical tie too', () => {
      const document = createYearDocument(1100)
      square(document, 'france', [0, 0, 4])
      square(document, 'aquitaine', [5, 5, 1], 'france')
      square(document, 'poitou', [1, 1, 1], 'aquitaine')

      expect(overlapsOf(document)).toEqual([])
    })

    it('hatches two vassals of one suzerain that overlap each other', () => {
      const document = createYearDocument(1100)
      square(document, 'france', [0, 0, 6])
      square(document, 'anjou', [1, 1, 2], 'france')
      square(document, 'maine', [2, 1, 2], 'france')

      expect(overlapsOf(document).map((piece) => piece.territories)).toEqual([['anjou', 'maine']])
    })

    it('leaves the suzerain out of a ground its vassal shares with a third territory', () => {
      const document = createYearDocument(1100)
      square(document, 'france', [0, 0, 4])
      square(document, 'flanders', [2, 2, 1], 'france')
      square(document, 'empire', [2, 2, 3])

      const pieces = overlapsOf(document)

      expect(pieces.some((piece) => piece.territories.includes('flanders'))).toBe(true)
      expect(
        pieces.every(
          (piece) =>
            !piece.territories.includes('france') || !piece.territories.includes('flanders')
        )
      ).toBe(true)
    })

    it('closes an open outline by the line between its ends, as its fill is', () => {
      const document = createYearDocument(1100)
      square(document, 'france', [0, 0, 2])
      square(document, 'empire', [1, 0, 2])
      const empire = document.claims[1]
      if (empire !== undefined) {
        // The last point dropped and the outline left open: the triangle (1,0) (3,0) (3,2), closed by its chord, crosses
        // France's east half under the diagonal — half a square degree.
        empire.rings = [empire.rings[0]?.slice(0, 3) ?? []]
        empire.open = [0]
      }

      expect(areaOf(overlapsOf(document)[0]?.area ?? [])).toBeCloseTo(0.5)
    })

    it('takes a territory’s two claims together', () => {
      const document = createYearDocument(1100)
      square(document, 'france', [0, 0, 1])
      square(document, 'france-bis', [3, 0, 1])
      const second = document.claims[1]
      if (second !== undefined) second.territory = 'france'

      expect(territoryShape(document, 'france')?.shape).toHaveLength(2)
    })

    it('reads a ring inside another of the same claim as a hole', () => {
      const document = createYearDocument(1100)
      square(document, 'france', [0, 0, 4])
      square(document, 'hole', [1, 1, 2])
      const [outer, inner] = document.claims
      if (outer !== undefined && inner !== undefined) outer.rings.push(...inner.rings)

      expect(areaOf(territoryShape(document, 'france')?.shape ?? [])).toBeCloseTo(12)
    })
  })

  describe('managed errors', () => {
    it('gives no shape to a territory with no claim', () => {
      const document = createYearDocument(1100)

      expect(territoryShape(document, 'nobody')).toBeNull()
    })

    it('gives no shape to an open line of two points, which encloses nothing', () => {
      const document = createYearDocument(1100)
      square(document, 'france', [0, 0, 1])
      const claim = document.claims[0]
      if (claim !== undefined) {
        claim.rings = [claim.rings[0]?.slice(0, 2) ?? []]
        claim.open = [0]
      }

      expect(territoryShape(document, 'france')).toBeNull()
    })
  })

  describe('unmanaged errors', () => {
    it('lets the geometry’s refusal of a degenerate ring through, for the caller to decide', () => {
      const document = createYearDocument(1100)
      square(document, 'france', [0, 0, 1])
      document.anchors[1] = [Number.NaN, 0]

      expect(() => territoryShape(document, 'france')).toThrow(/degenerate/)
    })
  })

  describe('edge cases', () => {
    it('walks a loop in the registry once round, never forever', () => {
      const document = createYearDocument(1100)
      square(document, 'a', [0, 0, 1], 'b')
      square(document, 'b', [0, 0, 1], 'a')

      expect([...suzerainsOf(document, 'a')].sort()).toEqual(['a', 'b'])
    })

    it('skips a pair whose boxes do not meet without intersecting it', () => {
      const document = createYearDocument(1100)
      square(document, 'france', [0, 0, 1])
      square(document, 'rus', [10, 10, 1])

      expect(overlapCandidates(document, shapesOf(document))).toEqual([])
    })
  })
})

const shared = (territory: string): ReadonlySet<string> =>
  new Set(territory === 'x' || territory === 'y' ? ['kingdom'] : [])

// CARTO-511, review ARCH-001: the one rule the hatches and a city's disputed zone are cut by.
describe('isOverlapPair', () => {
  /** A registry in a lookup: the county owes homage to the duchy, the duchy to the kingdom, the march to nobody. */
  const SUZERAINS: Readonly<Record<string, readonly string[]>> = {
    county: ['duchy', 'kingdom'],
    duchy: ['kingdom'],
    kingdom: [],
    march: [],
  }
  const above = (territory: string): ReadonlySet<string> => new Set(SUZERAINS[territory] ?? [])

  describe('happy path', () => {
    it('makes an overlap of two territories neither of which owes the other homage', () => {
      expect(isOverlapPair(above, 'march', 'duchy')).toBe(true)
    })
  })

  describe('variants', () => {
    it('makes a hierarchical tie, never an overlap, of a vassal and its suzerain, whichever comes first', () => {
      expect([
        isOverlapPair(above, 'duchy', 'kingdom'),
        isOverlapPair(above, 'kingdom', 'duchy'),
      ]).toEqual([false, false])
    })

    it('makes a hierarchical tie of a suzerain two levels up', () => {
      expect(isOverlapPair(above, 'kingdom', 'county')).toBe(false)
    })
  })

  // L3–L4: N/A — a pure predicate over the sets it is handed.

  describe('edge cases', () => {
    it('makes an overlap of two vassals of the same suzerain, co-vassals', () => {
      expect(isOverlapPair(shared, 'x', 'y')).toBe(true)
    })
  })
})
