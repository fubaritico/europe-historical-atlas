import { describe, expect, it } from 'vitest'

import { pointInRings } from './pointInRing'
import { poleOfInaccessibility } from './poleOfInaccessibility'

import type { PoleQuery } from './poleOfInaccessibility'

/**
 * A shape's query from its rings, even-odd, measured to every edge.
 * @param rings - the rings
 * @returns the query
 */
function ofRings(rings: [number, number][][]): PoleQuery {
  const xs = rings.flat().map(([x]) => x)
  const ys = rings.flat().map(([, y]) => y)
  const edges = rings.flatMap((ring) =>
    ring.map((a, i) => [a, ring[(i + 1) % ring.length] ?? a] as const)
  )
  return {
    bounds: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)],
    signedDistance: (x, y) => {
      const nearest = Math.min(
        ...edges.map(([[ax, ay], [bx, by]]) => {
          const dx = bx - ax
          const dy = by - ay
          const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)))
          return Math.hypot(x - (ax + t * dx), y - (ay + t * dy))
        })
      )
      return pointInRings([x, y], rings) ? nearest : -nearest
    },
  }
}

describe('poleOfInaccessibility', () => {
  describe('happy path', () => {
    it('finds the middle of a square', () => {
      const [x, y] = poleOfInaccessibility(
        ofRings([
          [
            [0, 0],
            [10, 0],
            [10, 10],
            [0, 10],
          ],
        ]),
        0.01
      )
      expect(x).toBeCloseTo(5, 1)
      expect(y).toBeCloseTo(5, 1)
    })

    it('lands inside an L, where the centroid would not be farthest from the edges', () => {
      // An L: a long bar along the bottom and a short one up the left; its box's centre (5, 5) is outside it.
      const ell: [number, number][] = [
        [0, 0],
        [10, 0],
        [10, 3],
        [3, 3],
        [3, 10],
        [0, 10],
      ]
      const [x, y] = poleOfInaccessibility(ofRings([ell]), 0.01)
      expect(pointInRings([x, y], [ell])).toBe(true)
      // The corner square is where the two bars meet, the widest place of the shape.
      expect(x).toBeLessThan(3)
      expect(y).toBeLessThan(3)
    })

    it('chooses the widest of two parts, as a realm and its island', () => {
      const realm: [number, number][] = [
        [0, 0],
        [10, 0],
        [10, 10],
        [0, 10],
      ]
      const island: [number, number][] = [
        [20, 0],
        [22, 0],
        [22, 2],
        [20, 2],
      ]
      const [x] = poleOfInaccessibility(ofRings([realm, island]), 0.01)
      expect(x).toBeCloseTo(5, 1)
    })

    it('avoids a hole in the middle', () => {
      const outer: [number, number][] = [
        [0, 0],
        [10, 0],
        [10, 10],
        [0, 10],
      ]
      const hole: [number, number][] = [
        [3, 3],
        [7, 3],
        [7, 7],
        [3, 7],
      ]
      const [x, y] = poleOfInaccessibility(ofRings([outer, hole]), 0.01)
      expect(pointInRings([x, y], [outer, hole])).toBe(true)
    })
  })

  describe('edge cases', () => {
    it('answers the box centre for a box with no extent', () => {
      expect(
        poleOfInaccessibility({ bounds: [2, 3, 2, 9], signedDistance: () => 0 }, 0.01)
      ).toEqual([2, 6])
    })
  })
})
