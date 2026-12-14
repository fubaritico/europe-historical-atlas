import { describe, expect, it } from 'vitest'

import { footprintOnMap, tierAt, tilesIn, wantedTiles } from './tileFrame'

import type { ImageTilesMeta } from '@europe-historical-atlas/core/pipeline/imageTiles'

/** The levels of detail's stops. */
const STOPS = [0, 0.45, 0.65, 0.8]

/**
 * A pyramid over a grid of 8 × 8 cells: tiers of 8, 4, 2 and 1 cells a tile, every tile held unless said.
 * @param held - the tiles held of each tier, by index; all by default
 * @returns the description
 */
function pyramid(held?: number[][]): ImageTilesMeta {
  const tiers = [8, 4, 2, 1].map((tileCells, index) => {
    const side = 8 / tileCells
    return {
      tileCells,
      tilePx: 4,
      tilesX: side,
      tilesY: side,
      held: held?.[index] ?? Array.from({ length: side * side }, (_, i) => i),
    }
  })
  return { version: 1, key: 'k', cellU: 1 / 8, cellV: 1 / 8, bandKm: 12, tiers }
}

describe('tileFrame', () => {
  describe('happy path', () => {
    it('wants the farthest tier whole, then the tier asked for and the one above it, in frame', () => {
      // The middle quarter of the map, at the third tier (2 cells a tile, 4 × 4 tiles).
      const wanted = wantedTiles(pyramid(), 2, { u0: 0.4, v0: 0.4, u1: 0.6, v1: 0.6 })
      expect(wanted[0]).toEqual([0, 0, 0])
      expect(wanted.filter(([tier]) => tier === 2)).toHaveLength(16)
      expect(wanted.filter(([tier]) => tier === 1)).toHaveLength(4)
      expect(wanted.some(([tier]) => tier === 3)).toBe(false)
    })
  })

  describe('variants', () => {
    it('reads one tier a level of detail, from its stop on', () => {
      expect([0, 0.44, 0.45, 0.7, 0.8, 1].map((zoom) => tierAt(zoom, STOPS))).toEqual([
        0, 0, 1, 2, 3, 3,
      ])
    })

    it('wants the farthest tier alone from afar', () => {
      expect(wantedTiles(pyramid(), 0, { u0: 0, v0: 0, u1: 1, v1: 1 })).toEqual([[0, 0, 0]])
    })

    it('takes a tile of margin around the footprint', () => {
      // One tile of the fourth tier (1 cell) under the footprint: three by three with the margin.
      expect(tilesIn(pyramid(), 3, { u0: 0.51, v0: 0.51, u1: 0.52, v1: 0.52 })).toHaveLength(9)
    })

    it('puts the camera’s footprint on the map, the plane’s centre at the map’s', () => {
      expect(
        footprintOnMap({ minX: -1, maxX: 1, minZ: -2, maxZ: 0 }, { width: 4, depth: 8 })
      ).toEqual({ u0: 0.25, u1: 0.75, v0: 0.25, v1: 0.5 })
    })
  })

  describe('managed errors', () => {
    it('wants no tile the build did not paint: it has no file', () => {
      const meta = pyramid([[], [0], [], []])
      expect(wantedTiles(meta, 1, { u0: 0, v0: 0, u1: 1, v1: 1 })).toEqual([[1, 0, 0]])
    })
  })

  // L4: N/A — pure arithmetic over a description already checked by its reader.

  describe('edge cases', () => {
    it('keeps a footprint past the map’s edge within the tiers', () => {
      const tiles = tilesIn(pyramid(), 1, { u0: -3, v0: -3, u1: 4, v1: 4 })
      expect(tiles).toHaveLength(4)
    })

    it('wants nothing of a tier the pyramid lacks', () => {
      expect(tilesIn(pyramid(), 7, { u0: 0, v0: 0, u1: 1, v1: 1 })).toEqual([])
    })
  })
})
