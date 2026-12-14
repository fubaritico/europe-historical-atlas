/**
 * The image tiles' stand-ins the layers' and the pipeline's suites share: a description of a small pyramid, and a port
 * whose tiles never come unless a test says so — no network, a real store on a few layers.
 */

import { vi } from 'vitest'

import { IMAGE_TILES_VERSION } from '@europe-historical-atlas/core/pipeline/imageTiles'

import { createTileStore } from '../tileCache'

import type { ImageTilesPort } from '../../../layers/layerContext'
import type { ImageTilesMeta } from '@europe-historical-atlas/core/pipeline/imageTiles'
import type { Mock } from 'vitest'

/** A tile's side in the stand-ins: small, so a store of them costs nothing. */
export const STAND_IN_TILE_PX = 4

/** One tile's pixels at the stand-ins' size, empty. */
export const STAND_IN_TILE = new Uint8Array(STAND_IN_TILE_PX * STAND_IN_TILE_PX * 4)

/**
 * A description of image tiles: four tiers of one tile each, the farthest tile held.
 * @param key - the key of the year's files it was painted from
 * @param tilePx - a tile's side, the stand-ins' by default
 * @returns the description
 */
export function tilesMeta(key: string, tilePx = STAND_IN_TILE_PX): ImageTilesMeta {
  const tier = (tileCells: number): ImageTilesMeta['tiers'][number] => ({
    tileCells,
    tilePx,
    tilesX: 1,
    tilesY: 1,
    held: tileCells === 256 ? [0] : [],
  })
  return {
    version: IMAGE_TILES_VERSION,
    key,
    cellU: 1 / 4,
    cellV: 1 / 4,
    bandKm: 12,
    tiers: [tier(256), tier(128), tier(64), tier(32)],
  }
}

/** The port, its collaborators mocks. */
export type StandInTiles = ImageTilesPort & {
  /** Every tile asked for. */
  readonly load: Mock<ImageTilesPort['load']>
  /** Told of each tile placed. */
  readonly landed: Mock<() => void>
  /** Told of a year's tiles given up. */
  readonly giveUp: Mock<ImageTilesPort['giveUp']>
}

/**
 * The image tiles' port, on a real store of a few layers, its tiles never coming.
 * @returns the port
 */
export function standInTiles(): StandInTiles {
  return {
    store: createTileStore({ tilePx: STAND_IN_TILE_PX, capacity: 8 }),
    load: vi.fn<ImageTilesPort['load']>(() => new Promise<Uint8Array>(() => undefined)),
    landed: vi.fn<() => void>(),
    giveUp: vi.fn<ImageTilesPort['giveUp']>(),
    now: () => 0,
  }
}
