import { describe, expect, it, vi } from 'vitest'

import { followInTurn } from './mapFillLayer'

import type { TileView } from '../imageTiles/tileFrame'

/** The whole map framed. */
const VIEW: TileView = {
  rect: { u0: 0, v0: 0, u1: 1, v1: 1 },
  eye: [0, 1, 0],
  focalPx: 1000,
  plane: { width: 1, depth: 1 },
}

/**
 * A countries' layer that lacks so many tiles, its calls recorded.
 * @param missing - what it answers
 * @returns the layer
 */
function layer(missing: number) {
  return {
    follow: vi.fn<(view: TileView, zoom: number, rank: number, fetch: boolean) => number>(
      () => missing
    ),
  }
}

// ATLAS-640: the dates kept ready fetch their tiles in frame, the nearest first, never before the map shown is whole;
// every one is told its rank each frame, fetching or not (review QUAL-002).
describe('followInTurn', () => {
  describe('happy path', () => {
    it('tells the map shown, then each map kept ready in turn, with its rank', () => {
      const shown = layer(0)
      const ahead = [layer(0), layer(0)]
      followInTurn(shown, ahead, VIEW, 0.5)
      expect([
        shown.follow.mock.calls[0]?.[2],
        ahead[0]?.follow.mock.calls[0]?.[2],
        ahead[1]?.follow.mock.calls[0]?.[2],
      ]).toEqual([0, 1, 2])
    })
  })

  describe('variants', () => {
    it('tells a map kept ready its rank but lets it fetch nothing while the map shown lacks a tile', () => {
      const ahead = [layer(0)]
      followInTurn(layer(3), ahead, VIEW, 0.5)
      expect(ahead[0]?.follow).toHaveBeenCalledWith(VIEW, 0.5, 1, false)
    })

    it('lets no map fetch past the first map kept ready that lacks a tile, each told its rank', () => {
      const ahead = [layer(0), layer(2), layer(0)]
      followInTurn(layer(0), ahead, VIEW, 0.5)
      expect(ahead.map((one) => one.follow.mock.calls[0]?.slice(2))).toEqual([
        [1, true],
        [2, true],
        [3, false],
      ])
    })
  })

  // L3, L4: N/A — nothing is fetched here; a layer's failures are its own (`tileFetcher`).

  describe('edge cases', () => {
    it('tells the map shown alone when no map is kept ready', () => {
      const shown = layer(0)
      followInTurn(shown, [], VIEW, 1)
      expect(shown.follow).toHaveBeenCalledWith(VIEW, 1, 0, true)
    })
  })
})
