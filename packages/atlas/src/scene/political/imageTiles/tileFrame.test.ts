import { describe, expect, it } from 'vitest'

import { focalPx, footprintOnMap, tierAt, tileViewOf, tilesIn, wantedTiles } from './tileFrame'

import type { TileAt, TileView } from './tileFrame'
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

/**
 * The camera at the map's south edge, half a unit up, over a plane of 8 × 8 units — a cell a unit, a tile's pixel a
 * quarter of its cells: a tier's tiles are split within its pixel's size times four of the eye (`focalPx` 4).
 */
const SOUTH_EDGE: TileView = {
  rect: { u0: 0, v0: 0, u1: 1, v1: 1 },
  eye: [0, 0.5, 4],
  focalPx: 4,
  plane: { width: 8, depth: 8 },
}

/**
 * How many tiles of each tier, past the farthest.
 * @param tiles - the tiles
 * @returns the count by tier
 */
function byTier(tiles: readonly TileAt[]): Record<number, number> {
  const counts: Record<number, number> = {}
  for (const [tier] of tiles) if (tier > 0) counts[tier] = (counts[tier] ?? 0) + 1
  return counts
}

/**
 * The tiles of the fourth tier the camera wants in the west half and in the east half, from an eye at the south edge.
 * @param eye - where the camera stands
 * @returns the two counts
 */
function fourthOf(eye: TileView['eye']): [number, number] {
  const fourth = wantedTiles(pyramid(), 3, { ...SOUTH_EDGE, eye }, 100, 0).filter(([k]) => k === 3)
  const west = fourth.filter(([, tx]) => tx < 4).length
  return [west, fourth.length - west]
}

describe('tileFrame', () => {
  describe('happy path', () => {
    it('wants the farthest tier whole, then each tile at the tier its distance to the camera calls for', () => {
      // The far half at the second tier, the near half at the third, the two tiles under the eye at the fourth.
      const wanted = wantedTiles(pyramid(), 3, SOUTH_EDGE, 100, 0)
      expect([wanted[0], byTier(wanted)]).toEqual([[0, 0, 0], { 1: 2, 2: 6, 3: 8 }])
    })

    // ATLAS-735: a tier is a level of homage too — a tile above the level shown draws its suzerains' bands only.
    it('splits every tile in frame down to the tier of the level shown, however small its pixels', () => {
      // From far up, every tile's pixels already finer than the screen's: by fineness alone, the farthest tier only;
      // held at the third, the level shown, all its tiles of the frame.
      const high = { ...SOUTH_EDGE, eye: [0, 40, 4] as const }
      expect(byTier(wantedTiles(pyramid(), 3, high, 100, 0))).toEqual({})
      expect(byTier(wantedTiles(pyramid(), 3, high, 100, 2))).toEqual({ 2: 16 })
    })

    it('keeps the near side at the tier of the level shown when the budget runs out, the far side coarser', () => {
      // A budget of seven past the farthest: the four of the third tier under the eye, the three others of the second.
      const wanted = wantedTiles(pyramid(), 3, SOUTH_EDGE, 7, 2).slice(1)
      expect(byTier(wanted)).toEqual({ 1: 3, 2: 4 })
      expect(wanted[0]?.[0]).toBe(2)
      expect(wanted.some(([k]) => k < 2)).toBe(true)
    })

    it('wants the nearest tiles first', () => {
      expect(wantedTiles(pyramid(), 3, SOUTH_EDGE, 100, 0)[1]?.[0]).toBe(3)
    })
  })

  describe('variants', () => {
    it('reads one tier a level of detail, from its stop on', () => {
      expect([0, 0.44, 0.45, 0.7, 0.8, 1].map((zoom) => tierAt(zoom, STOPS))).toEqual([
        0, 0, 1, 2, 3, 3,
      ])
    })

    it('wants the farthest tier alone from afar', () => {
      expect(wantedTiles(pyramid(), 0, SOUTH_EDGE, 100, 0)).toEqual([[0, 0, 0]])
    })

    it('wants no tile finer than the tier the zoom asks for', () => {
      expect(byTier(wantedTiles(pyramid(), 1, SOUTH_EDGE, 100, 0))).toEqual({ 1: 4 })
    })

    it('wants only the tiles the footprint meets', () => {
      // The far half of the map only: its two tiles of the second tier, too far to be split.
      const view = { ...SOUTH_EDGE, rect: { u0: 0, v0: 0, u1: 1, v1: 0.4 } }
      expect(byTier(wantedTiles(pyramid(), 3, view, 100, 0))).toEqual({ 1: 2 })
    })

    it('splits further the side the camera stands over', () => {
      // The eye over the west quarter: every tile of the fourth tier in the west half — four and four when it stands
      // over the middle.
      expect([fourthOf([-3, 0.5, 4]), fourthOf([0, 0.5, 4])]).toEqual([
        [8, 0],
        [4, 4],
      ])
    })

    it('splits a tile into its children the footprint meets only', () => {
      // The west half framed: no tile of the east half, however near the camera.
      const view = { ...SOUTH_EDGE, rect: { u0: 0, v0: 0, u1: 0.5, v1: 1 } }
      const wanted = wantedTiles(pyramid(), 3, view, 100, 0).slice(1)
      expect(wanted.filter(([tier, tx]) => (tx * 8) / 2 ** tier >= 4)).toEqual([])
      expect(byTier(wanted)).toEqual({ 1: 1, 2: 3, 3: 4 })
    })

    it('wants the nearest first when the budget stops the splitting', () => {
      const wanted = wantedTiles(pyramid(), 3, SOUTH_EDGE, 10, 0).slice(1)
      // The near row of the third tier before the far tiles of the second.
      expect(wanted.slice(0, 2).map(([tier, , ty]) => [tier, ty])).toEqual([
        [2, 3],
        [2, 3],
      ])
    })

    it('stops splitting before passing the budget, the near side split first', () => {
      // The two near tiles of the second tier split (2 + 8 = 10); the next split would make 13.
      const wanted = wantedTiles(pyramid(), 3, SOUTH_EDGE, 10, 0)
      expect(byTier(wanted)).toEqual({ 1: 2, 2: 8 })
    })

    it('reads a camera’s focal length from the screen’s height and its field', () => {
      expect(focalPx(2, 90)).toBeCloseTo(1)
    })

    it('puts the camera’s view of the ground on the map', () => {
      const view = tileViewOf(
        { footprint: { minX: -1, maxX: 1, minZ: -2, maxZ: 0 }, eye: [0, 1, 3], focalPx: 9 },
        { width: 4, depth: 8 }
      )
      expect(view).toEqual({
        rect: { u0: 0.25, u1: 0.75, v0: 0.25, v1: 0.5 },
        eye: [0, 1, 3],
        focalPx: 9,
        plane: { width: 4, depth: 8 },
      })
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
      const meta = pyramid([[0], [0], [], []])
      expect(wantedTiles(meta, 1, SOUTH_EDGE, 100, 0)).toEqual([
        [0, 0, 0],
        [1, 0, 0],
      ])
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
