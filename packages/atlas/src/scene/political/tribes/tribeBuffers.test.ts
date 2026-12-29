// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'

import { planeHeight } from '@europe-historical-atlas/core/pipeline/gridDrape'

import { GRID, PATCH, nodeY, options } from './testing/tribeFixtures'
import { tribeBuffers } from './tribeBuffers'

describe('tribeBuffers', () => {
  describe('happy path', () => {
    it('lays each vertex on the relief plane under it, in world space', () => {
      const { positions } = tribeBuffers(options())
      expect(positions[0]).toBeCloseTo((0.1 - 0.5) * 4)
      expect(positions[1]).toBeCloseTo(planeHeight(0.1, 0.1, GRID, nodeY))
      expect(positions[2]).toBeCloseTo((0.1 - 0.5) * 2)
    })

    it('carries each vertex’s distances, its land and the tribe’s colour beside it', () => {
      const { distances, tints, claimed, land } = tribeBuffers(options())
      expect([...distances]).toEqual([-20, -10, 0, 5, 10, 30])
      expect([...claimed]).toEqual([40, 40, 40, 40, -3, 40])
      expect([...land]).toEqual([1, 1, 1, 1, 1, 0])
      expect([...tints.slice(0, 3)]).toEqual([65, 88, 11])
    })
  })

  describe('variants', () => {
    it('puts two tribes one after the other, each in its colour', () => {
      const other = { ...PATCH, tint: { r: 1, g: 2, b: 3 } }
      const { tints, distances } = tribeBuffers(options({ patches: [PATCH, other] }))
      expect(distances.length).toBe(12)
      expect([...tints.slice(18, 21)]).toEqual([1, 2, 3])
    })

    // 2026-12-15: the patches' vertices are shared — each patch's indices name its own, past the patches before it
    it('moves each tribe’s indices past the vertices of the tribes before it', () => {
      const shared = {
        ...PATCH,
        vertices: PATCH.vertices.slice(0, 8),
        indices: Uint32Array.from([0, 1, 2, 2, 1, 3]),
        distances: PATCH.distances.slice(0, 4),
        claimed: PATCH.claimed.slice(0, 4),
        land: PATCH.land.slice(0, 4),
      }
      const { indices, positions } = tribeBuffers(options({ patches: [PATCH, shared] }))
      expect([...indices]).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 8, 7, 9])
      expect(positions.length).toBe(3 * 10)
    })
  })

  // ATLAS-828: the shader hides a vassal tribe until its level.
  describe('the level a tribe is drawn from', () => {
    it('writes each patch’s own over its vertices', () => {
      const { shownFrom } = tribeBuffers(options({ patches: [PATCH, { ...PATCH, shownFrom: 2 }] }))
      expect([...shownFrom]).toEqual([0, 0, 0, 0, 0, 0, 2, 2, 2, 2, 2, 2])
    })

    // The ground of a people and its vassal peoples leaves as they come in; nought says a patch lasts.
    it('writes the level each patch gives way at, nought for one that lasts', () => {
      const { shownUntil } = tribeBuffers(
        options({ patches: [PATCH, { ...PATCH, shownUntil: 1 }] })
      )
      expect([...shownUntil]).toEqual([0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 1, 1])
    })
  })

  describe('the three styles', () => {
    // CARTO-439, CARTO-447: the shader reads the style per vertex — each patch's vertices carry their own.
    it('numbers every vertex of a patch by its style: the band 0, the rim 1, the margin 2, the distant 3', () => {
      const rim = { ...PATCH, style: 'outlined' as const }
      const margin = { ...PATCH, style: 'margin' as const }
      const distant = { ...PATCH, style: 'distant' as const }
      const { style } = tribeBuffers(options({ patches: [PATCH, rim, margin, distant] }))
      expect([...style]).toEqual([
        0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 1, 1, 2, 2, 2, 2, 2, 2, 3, 3, 3, 3, 3, 3,
      ])
    })
  })

  describe('managed errors', () => {
    it('refuses a patch with fewer distances than vertices', () => {
      const short = { ...PATCH, distances: Float32Array.from([1, 2]) }
      expect(() => tribeBuffers(options({ patches: [short] }))).toThrow(/distances/)
    })

    it('refuses a patch with fewer land values than vertices', () => {
      const short = { ...PATCH, land: Float32Array.from([1]) }
      expect(() => tribeBuffers(options({ patches: [short] }))).toThrow(/land/)
    })

    it('refuses an index that names no vertex of its patch — it would draw another tribe’s', () => {
      const past = { ...PATCH, indices: Uint32Array.from([0, 1, 6]) }
      const loose = { ...PATCH, indices: Uint32Array.from([0, 1]) }
      expect(() => tribeBuffers(options({ patches: [past, PATCH] }))).toThrow(/indices/)
      expect(() => tribeBuffers(options({ patches: [loose] }))).toThrow(/indices/)
    })
  })

  describe('unmanaged errors', () => {
    // L4: N/A — arithmetic over typed arrays the caller built; nothing asynchronous.
    it('carries a NaN distance through, rather than reading it as far outside', () => {
      const broken = { ...PATCH, distances: Float32Array.from([Number.NaN, 0, 0, 0, 0, 0]) }
      expect(tribeBuffers(options({ patches: [broken] })).distances[0]).toBeNaN()
    })
  })

  describe('edge cases', () => {
    it('builds empty buffers for no tribe', () => {
      const { positions, distances } = tribeBuffers(options({ patches: [] }))
      expect(positions.length).toBe(0)
      expect(distances.length).toBe(0)
    })
  })
})
