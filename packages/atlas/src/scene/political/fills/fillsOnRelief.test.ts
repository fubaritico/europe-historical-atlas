// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'

import { UNMEASURED_BAND_KM } from '@europe-historical-atlas/core/data/vassalBand'
import { TINT_BYTES, fillBuffers } from '@europe-historical-atlas/core/pipeline/fillBuffers'
import { planeHeight } from '@europe-historical-atlas/core/pipeline/gridDrape'

import {
  DEPTH,
  GRID,
  LORD,
  VASSAL,
  WORLD_WIDTH,
  bandedTerritories,
  nodeY,
  options,
  raycastHeight,
  segX,
  segY,
  twoTerritories,
} from './testing/fillFixtures'

describe('planeHeight', () => {
  describe('happy path', () => {
    it('is the height of the real relief mesh under the point, wherever it falls in a cell', () => {
      // The split is asserted against three's own PlaneGeometry, not against our reading of it: a ray
      // dropped onto the built relief must land where the fill puts its vertex (session review ARCH-003).
      for (const [u, v] of [
        [0.13, 0.27],
        [0.61, 0.08],
        [0.5, 0.5],
        [0.88, 0.71],
        [0.33, 0.94],
        [0.0625, 0.1875],
      ] as const)
        expect(planeHeight(u, v, GRID, nodeY)).toBeCloseTo(raycastHeight(u, v), 6)
    })
  })

  describe('variants', () => {
    it('agrees on both sides of a cell diagonal, where the two planes meet', () => {
      // Cell (2, 3): its diagonal runs from (2, 4) to (3, 3) in cells.
      const u = 2.3 / segX
      const v = 3.7 / segY
      expect(planeHeight(u, v, GRID, nodeY)).toBeCloseTo(raycastHeight(u, v), 6)
    })

    it('is the node height on a node', () => {
      expect(planeHeight(3 / segX, 5 / segY, GRID, nodeY)).toBeCloseTo(nodeY(3, 5), 9)
    })
  })

  // L3 (managed errors): N/A — it reads a grid of heights and returns one; nothing can be refused.

  describe('unmanaged errors', () => {
    it('carries a NaN height through rather than putting the fill at sea level', () => {
      expect(planeHeight(0.5, 0.5, GRID, () => Number.NaN)).toBeNaN()
    })
  })

  describe('edge cases', () => {
    it('clamps a point past the far edge onto the last row and column', () => {
      expect(planeHeight(1, 1, GRID, nodeY)).toBeCloseTo(nodeY(segX, segY), 9)
      expect(planeHeight(1.2, -0.1, GRID, nodeY)).toBeCloseTo(nodeY(segX, 0), 9)
    })
  })
})

describe('fillBuffers', () => {
  describe('happy path', () => {
    it('lays every vertex on the relief and paints it its territory tint', () => {
      const { positions, tints } = fillBuffers(options())
      expect(positions.length).toBeGreaterThan(0)
      for (let k = 0; k < positions.length; k += 3) {
        const u = (positions[k] ?? 0) / WORLD_WIDTH + 0.5
        const v = (positions[k + 2] ?? 0) / DEPTH + 0.5
        expect(positions[k + 1]).toBeCloseTo(raycastHeight(u, v), 5)
      }
      expect(tints).toHaveLength(1)
      expect(Array.from(tints[0]?.slice(0, 3) ?? [])).toEqual([200, 40, 10])
    })
  })

  describe('variants', () => {
    it('writes one tint buffer per level, the vassal in its lord’s colour at level 0', () => {
      const fills = twoTerritories()
      const { positions, tints } = fillBuffers(
        options({
          fills,
          tintLevels: [
            [LORD, LORD],
            [LORD, VASSAL],
          ],
        })
      )
      const lordVertices = Math.floor((fills[0]?.vertices.length ?? 0) / 2)
      const last = (positions.length / 3 - 1) * TINT_BYTES
      expect(tints).toHaveLength(2)
      expect(Array.from(tints[0]?.slice(last, last + 4) ?? [])).toEqual([10, 20, 30, 255])
      expect(Array.from(tints[1]?.slice(last, last + 4) ?? [])).toEqual([200, 100, 50, 255])
      expect(Array.from(tints[1]?.slice(0, 4) ?? [])).toEqual([10, 20, 30, 255])
      expect(lordVertices).toBeGreaterThan(0)
    })

    // ATLAS-333: each territory's indices point at its own vertices, past those of the territories written before it.
    it('draws the vassal’s triangles on the vassal’s vertices, not on its lord’s', () => {
      const fills = twoTerritories()
      const { positions, indices } = fillBuffers(
        options({
          fills,
          tintLevels: [
            [LORD, LORD],
            [LORD, VASSAL],
          ],
        })
      )
      const lord = fills[0]
      const vassal = fills[1]
      if (lord === undefined || vassal === undefined) throw new Error('test: two territories')
      const drawn = Array.from(indices.slice(lord.indices.length)).map((index) =>
        Math.round(((positions[3 * index] ?? 0) / WORLD_WIDTH + 0.5) * 1e6)
      )
      const cut = Array.from(vassal.indices).map((index) =>
        Math.round((vassal.vertices[2 * index] ?? 0) * 1e6)
      )
      expect(drawn).toEqual(cut)
    })

    // ATLAS-398: the vassal's band depth and distances over its own run; the lord, unmeasured, reads deep inside — its
    // colour whole, never a distance of nought that would band all of it (review ARCH-002, 2026-11-09).
    it('writes the vassal’s band depth and distances over its own vertices, the unmeasured lord deep inside', () => {
      const fills = bandedTerritories()
      const { bandDepth, bandKm } = fillBuffers(
        options({
          fills,
          tintLevels: [
            [LORD, LORD],
            [LORD, VASSAL],
          ],
          bandDepths: [0, 1],
        })
      )
      const lordVertices = Math.floor((fills[0]?.vertices.length ?? 0) / 2)
      expect(lordVertices).toBeGreaterThan(0)
      expect(Array.from(bandDepth.slice(0, lordVertices)).every((depth) => depth === 0)).toBe(true)
      expect(Array.from(bandDepth.slice(lordVertices)).every((depth) => depth === 1)).toBe(true)
      // Measured at both levels, alone in its colour at each: its own outline twice (ATLAS-603).
      const own = Array.from(fills[1]?.levelKm?.[0] ?? [])
      expect(own.length).toBeGreaterThan(0)
      expect(bandKm).toHaveLength(2)
      for (const level of bandKm) {
        expect(Array.from(level.slice(lordVertices))).toEqual(own)
        expect(
          Array.from(level.slice(0, lordVertices)).every((km) => km === UNMEASURED_BAND_KM)
        ).toBe(true)
      }
    })

    it('starts the indices at the first written vertex when the territory before is unfilled', () => {
      const { indices } = fillBuffers(
        options({
          fills: twoTerritories(),
          tintLevels: [
            [null, VASSAL],
            [null, VASSAL],
          ],
        })
      )
      expect(Math.min(...indices)).toBe(0)
    })
  })

  describe('managed errors', () => {
    it('leaves out a territory with no tint at the deepest level', () => {
      const { positions } = fillBuffers(options({ tintLevels: [[null]] }))
      expect(positions.length).toBe(0)
    })

    it('leaves a territory out of every level when its deepest tint is null', () => {
      const { positions, tints } = fillBuffers(
        options({
          fills: twoTerritories(),
          tintLevels: [
            [LORD, null],
            [LORD, null],
          ],
        })
      )
      expect(tints[0]?.length).toBe((positions.length / 3) * TINT_BYTES)
      expect(tints[1]?.length).toBe((positions.length / 3) * TINT_BYTES)
    })

    // CARTO-445: an uncoloured suzerain leaves its vassal bare from afar, its own colour close up.
    it('fills a vassal bare at the levels it wears an uncoloured suzerain, painted at its own', () => {
      const fills = twoTerritories()
      const { positions, tints } = fillBuffers(
        options({
          fills,
          tintLevels: [
            [null, null],
            [null, VASSAL],
          ],
        })
      )
      const last = (positions.length / 3 - 1) * TINT_BYTES
      expect(positions.length / 3).toBe(Math.floor((fills[1]?.vertices.length ?? 0) / 2))
      expect(Array.from(tints[0]?.slice(last, last + 4) ?? [])).toEqual([0, 0, 0, 0])
      expect(Array.from(tints[1]?.slice(last, last + 4) ?? [])).toEqual([200, 100, 50, 255])
    })

    // CARTO-445: an uncoloured vassal wears its suzerain's colour from afar, and is bare close up.
    it('fills an uncoloured vassal in its lord’s colour from afar, bare at its own level', () => {
      const { positions, tints } = fillBuffers(
        options({
          fills: twoTerritories(),
          tintLevels: [
            [LORD, LORD],
            [LORD, null],
          ],
        })
      )
      const last = (positions.length / 3 - 1) * TINT_BYTES
      expect(Array.from(tints[0]?.slice(last, last + 4) ?? [])).toEqual([10, 20, 30, 255])
      expect(Array.from(tints[1]?.slice(last, last + 4) ?? [])).toEqual([0, 0, 0, 0])
    })
  })

  describe('unmanaged errors', () => {
    it('throws when no level is given', () => {
      expect(() => fillBuffers(options({ tintLevels: [] }))).toThrow(/no tint level/)
    })

    // ATLAS-398. Mutation: reading a missing distance as nought would put the whole vassal in its band, silently.
    it('throws when a vassal of the settling was cut without its band’s distances', () => {
      expect(() =>
        fillBuffers(
          options({
            fills: twoTerritories(),
            tintLevels: [
              [LORD, LORD],
              [LORD, VASSAL],
            ],
            bandDepths: [0, 1],
          })
        )
      ).toThrow(/was cut without its band/)
    })

    it('throws when a filled territory has no band depth', () => {
      expect(() =>
        fillBuffers(
          options({ fills: twoTerritories(), tintLevels: [[LORD, VASSAL]], bandDepths: [0] })
        )
      ).toThrow(/territory 1 is filled but has no band depth/)
    })
  })

  describe('edge cases', () => {
    it('writes nothing for no territory', () => {
      const { positions, tints } = fillBuffers(options({ fills: [], tintLevels: [[], []] }))
      expect(positions.length).toBe(0)
      expect(tints.map((bytes) => bytes.length)).toEqual([0, 0])
    })
  })
})
