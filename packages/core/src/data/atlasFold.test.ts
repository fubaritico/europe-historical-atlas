import { describe, expect, it } from 'vitest'

import { foldForAtlas, mergeSharedEdges } from './atlasFold'
import { borderRunsOf } from './borderGraph'
import { openYearDocument } from './yearDocument'

import type { AuthoredYear, PairBorder, YearClaim, YearTerritory } from './yearFormat'

const territory = (
  id: string,
  suzerain: string | null = null,
  rank: string | null = null,
  showInAtlas?: boolean
): YearTerritory => ({
  id,
  name: id,
  rank,
  status: null,
  suzerain,
  existsFrom: null,
  existsTo: null,
  colour: null,
  wikidata: null,
  ...(showInAtlas === undefined ? {} : { showInAtlas }),
})

/**
 * A strip of five unit squares side by side, on a grid of anchors: `0…5` along the bottom, `6…11` along the top, so
 * square `n` is `[n, n + 1, n + 7, n + 6]` and two neighbours share the edge between `n + 1` and `n + 7`.
 */
const ANCHORS: [number, number][] = [
  ...[0, 1, 2, 3, 4, 5].map((x): [number, number] => [x, 0]),
  ...[0, 1, 2, 3, 4, 5].map((x): [number, number] => [x, 1]),
]

const square = (n: number): number[] => [n, n + 1, n + 7, n + 6]

/** The edges of a set of closed rings, each as `low:high`, sorted — what a ground is bounded by. */
const edges = (rings: readonly (readonly number[])[]): string[] =>
  rings
    .flatMap((ring) =>
      ring.map((a, at) => {
        const b = ring[(at + 1) % ring.length] ?? -1
        return a < b ? `${String(a)}:${String(b)}` : `${String(b)}:${String(a)}`
      })
    )
    .sort()

/**
 * France, Normandy under it, Brittany under Normandy, Léon under Brittany, and England apart — one square each, in
 * that order along the strip.
 */
function year(
  overrides: {
    territories?: YearTerritory[]
    claims?: YearClaim[]
    pairs?: PairBorder[]
  } = {}
): AuthoredYear {
  return {
    year: 1200,
    registry: {
      version: 1,
      year: 1200,
      territories: overrides.territories ?? [
        territory('france', null, 'kingdom'),
        territory('normandy', 'france', 'duchy'),
        territory('brittany', 'normandy', 'duchy'),
        territory('leon', 'brittany', 'viscounty'),
        territory('england', null, 'kingdom'),
      ],
    },
    territories: {
      version: 1,
      year: 1200,
      sources: [{ id: 0, name: 'test', licence: 'public domain' }],
      anchors: ANCHORS,
      anchorSource: ANCHORS.map(() => 0),
      claims: overrides.claims ?? [
        { territory: 'france', rings: [square(0)] },
        { territory: 'normandy', rings: [square(1)] },
        { territory: 'brittany', rings: [square(2)] },
        { territory: 'leon', rings: [square(3)] },
        { territory: 'england', rings: [square(4)] },
      ],
      deliberateGaps: [],
    },
    borders: { version: 1, year: 1200, pairs: overrides.pairs ?? [], runs: [] },
  }
}

const claimOf = (folded: AuthoredYear, id: string): YearClaim | undefined =>
  folded.territories.claims.find((claim) => claim.territory === id)

describe('mergeSharedEdges', () => {
  describe('happy path', () => {
    it('makes one ring of two squares sharing an edge', () => {
      const merged = mergeSharedEdges([square(0), square(1)])
      expect(merged).toHaveLength(1)
      expect(edges(merged)).toEqual(edges([[0, 1, 2, 8, 7, 6]]))
    })
  })

  describe('variants', () => {
    it('keeps as it was a ring that shares no edge', () => {
      const merged = mergeSharedEdges([square(0), square(1), square(3)])
      expect(merged).toContainEqual(square(3))
      expect(merged).toHaveLength(2)
    })

    it('merges a chain of three squares into one ring', () => {
      const merged = mergeSharedEdges([square(0), square(1), square(2)])
      expect(merged).toHaveLength(1)
      expect(edges(merged)).toEqual(edges([[0, 1, 2, 3, 9, 8, 7, 6]]))
    })

    // Guard against an edge found only when both rings walk it the same way.
    it('finds a shared edge whichever way each ring walks it', () => {
      const reversed = [...square(1)].reverse()
      expect(edges(mergeSharedEdges([square(0), reversed]))).toEqual(edges([[0, 1, 2, 8, 7, 6]]))
    })
  })

  describe('managed errors', () => {
    // L3: N/A — nothing is refused: rings that share no anchor are kept as drawn.
    it('keeps both rings where they touch at one point only', () => {
      const merged = mergeSharedEdges([square(0), [1, 2, 20]])
      expect(merged).toEqual([square(0), [1, 2, 20]])
    })
  })

  describe('unmanaged errors', () => {
    // L4: N/A — no async operation, no input the type lets through unchecked.
    it('answers no ring for no ring', () => {
      expect(mergeSharedEdges([])).toEqual([])
    })
  })

  describe('edge cases', () => {
    // Two merged grounds touching at one anchor, 7: four edges are left there, and the walk passes it twice.
    it('closes two rings where two merged grounds touch at one point', () => {
      const merged = mergeSharedEdges([square(0), square(1), [7, 40, 41], [40, 42, 41]])
      expect(merged).toHaveLength(2)
      // No ring passes a point twice: the loop met at 7 was cut off as its own ring.
      for (const ring of merged) expect(new Set(ring).size).toBe(ring.length)
      expect(edges(merged)).toEqual(
        edges([
          [0, 1, 2, 8, 7, 6],
          [7, 40, 42, 41],
        ])
      )
    })

    it('removes a ring drawn twice', () => {
      expect(mergeSharedEdges([square(0), square(0)])).toEqual([])
    })
  })
})

describe('foldForAtlas', () => {
  describe('happy path', () => {
    it('gives the folded territories’ ground to the first suzerain shown, as one ring', () => {
      const folded = foldForAtlas(year())
      const normandy = claimOf(folded, 'normandy')
      expect(normandy?.rings).toHaveLength(1)
      expect(edges(normandy?.rings ?? [])).toEqual(edges([[1, 2, 3, 4, 10, 9, 8, 7]]))
    })

    it('takes the folded territories out of the registry and of the claims', () => {
      const folded = foldForAtlas(year())
      expect(folded.registry.territories.map(({ id }) => id)).toEqual([
        'france',
        'normandy',
        'england',
      ])
      expect(folded.territories.claims.map((claim) => claim.territory)).toEqual([
        'france',
        'normandy',
        'england',
      ])
    })

    // The proof the map needs: no border is derived between a folded territory and its receiver.
    it('leaves no border where a folded territory met its receiver', () => {
      const runs = borderRunsOf(openYearDocument(foldForAtlas(year())))
      const walked = runs.flatMap(({ run }) =>
        run.slice(1).map((to, at) => {
          const from = run[at] ?? -1
          return from < to ? `${String(from)}:${String(to)}` : `${String(to)}:${String(from)}`
        })
      )
      // The edge Normandy shared with Brittany, and the one Brittany shared with Léon.
      expect(walked).not.toContain('2:8')
      expect(walked).not.toContain('3:9')
      // The one Léon shared with England is a frontier still, Normandy's now.
      expect(walked).toContain('4:10')
      expect(runs.some((run) => run.owners.includes('brittany'))).toBe(false)
      expect(runs.some((run) => run.owners.includes('leon'))).toBe(false)
    })
  })

  describe('variants', () => {
    it('moves a shown territory one rank up when its suzerain is folded', () => {
      const folded = foldForAtlas(
        year({
          territories: [
            territory('france', null, 'kingdom'),
            territory('normandy', 'france', 'duchy'),
            territory('brittany', 'normandy', 'duchy'),
            territory('leon', 'brittany', 'viscounty', true),
            territory('england', null, 'kingdom'),
          ],
        })
      )
      expect(folded.registry.territories.find(({ id }) => id === 'leon')?.suzerain).toBe('normandy')
      expect(claimOf(folded, 'leon')?.rings).toEqual([square(3)])
    })

    it('keeps a territory whose box is ticked', () => {
      const folded = foldForAtlas(
        year({
          territories: [
            territory('france', null, 'kingdom'),
            territory('normandy', 'france', 'duchy'),
            territory('brittany', 'normandy', 'duchy', true),
            territory('leon', 'brittany', 'viscounty'),
            territory('england', null, 'kingdom'),
          ],
        })
      )
      expect(claimOf(folded, 'normandy')?.rings).toEqual([square(1)])
      expect(edges(claimOf(folded, 'brittany')?.rings ?? [])).toEqual(edges([[2, 3, 4, 10, 9, 8]]))
    })

    it('hands a folded territory’s dressed border to its receiver', () => {
      const pair: PairBorder = {
        between: ['leon', 'england'],
        type: 'contested',
        hand: 'bold',
        source: null,
        note: null,
      }
      const folded = foldForAtlas(year({ pairs: [pair] }))
      expect(folded.borders.pairs).toEqual([{ ...pair, between: ['normandy', 'england'] }])
    })

    it('drops a dressed border between a folded territory and its receiver', () => {
      const pair: PairBorder = {
        between: ['brittany', 'normandy'],
        type: 'agreed',
        hand: 'bold',
        source: null,
        note: null,
      }
      expect(foldForAtlas(year({ pairs: [pair] })).borders.pairs).toEqual([])
    })

    // Guard against the folded territory's dress replacing the one the author gave the pair shown.
    it('keeps the author’s dress of a pair shown over a folded territory’s', () => {
      const dress = { type: 'agreed' as const, source: null, note: null }
      const folded = foldForAtlas(
        year({
          pairs: [
            { ...dress, between: ['leon', 'england'], hand: 'dotted' },
            { ...dress, between: ['england', 'normandy'], hand: 'bold' },
          ],
        })
      )
      expect(folded.borders.pairs).toEqual([
        { ...dress, between: ['england', 'normandy'], hand: 'bold' },
      ])
    })

    it('gives a receiver with no outline of its own the ground folded into it', () => {
      const folded = foldForAtlas(
        year({
          claims: [
            { territory: 'france', rings: [square(0)] },
            { territory: 'brittany', rings: [square(2)] },
          ],
        })
      )
      expect(claimOf(folded, 'normandy')?.rings).toEqual([square(2)])
    })
  })

  describe('managed errors', () => {
    it('does not draw the open outline of a folded territory', () => {
      const folded = foldForAtlas(
        year({
          claims: [
            { territory: 'normandy', rings: [square(1)] },
            { territory: 'brittany', rings: [square(2), [3, 4]], open: [1] },
          ],
        })
      )
      const normandy = claimOf(folded, 'normandy')
      expect(normandy?.open).toBeUndefined()
      expect(edges(normandy?.rings ?? [])).toEqual(edges([[1, 2, 3, 9, 8, 7]]))
    })

    it('keeps the receiver’s own open outline, after its ground', () => {
      const folded = foldForAtlas(
        year({
          claims: [
            { territory: 'normandy', rings: [[4, 5], square(1)], open: [0] },
            { territory: 'brittany', rings: [square(2)] },
          ],
        })
      )
      const normandy = claimOf(folded, 'normandy')
      expect(normandy?.rings).toHaveLength(2)
      expect(normandy?.rings[1]).toEqual([4, 5])
      expect(normandy?.open).toEqual([1])
    })
  })

  describe('unmanaged errors', () => {
    // L4: N/A — no async operation; a year whose suzerain names nobody is refused before, by `assembleAuthoredYear`.
    it('throws on a suzerain the registry lacks', () => {
      expect(() =>
        foldForAtlas(year({ territories: [territory('a', 'nobody')], claims: [] }))
      ).toThrow(/names no territory/)
    })
  })

  describe('edge cases', () => {
    it('hands back the year itself when nothing is folded', () => {
      const whole = year({
        territories: [
          territory('france', null, 'kingdom'),
          territory('normandy', 'france', 'duchy'),
        ],
        claims: [
          { territory: 'france', rings: [square(0)] },
          { territory: 'normandy', rings: [square(1)] },
        ],
      })
      expect(foldForAtlas(whole)).toBe(whole)
    })

    it('never changes the year it is given', () => {
      const whole = year()
      const before = JSON.stringify(whole)
      foldForAtlas(whole)
      expect(JSON.stringify(whole)).toBe(before)
    })

    it('leaves a claim that receives nothing as the very same object', () => {
      const whole = year()
      expect(claimOf(foldForAtlas(whole), 'england')).toBe(claimOf(whole, 'england'))
    })
  })
})
