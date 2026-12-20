/**
 * The image tiles' stand-ins the layers' and the pipeline's suites share: a description of a small pyramid, and a port
 * whose tiles never come unless a test says so — no network, a real store on a few layers.
 */

import { vi } from 'vitest'

import { IMAGE_TILES_VERSION } from '@europe-historical-atlas/core/pipeline/imageTiles'

import { createTileStore } from '../tileCache'

import type { ImageTilesPort } from '../../../layers/layerContext'
import type { TileImage, TileUpload } from '../tileCache'
import type { ImageTilesMeta } from '@europe-historical-atlas/core/pipeline/imageTiles'
import type { Mock } from 'vitest'

/** A tile's side in the stand-ins: small, so a store of them costs nothing. */
export const STAND_IN_TILE_PX = 4

/**
 * A tile as the browser hands it, without a browser: its size, and a `close` to see it let go.
 * @param side - its side, the stand-ins' by default
 * @returns the tile
 */
export function fakeTile(side = STAND_IN_TILE_PX): TileImage & { close: Mock<() => void> } {
  return { width: side, height: side, close: vi.fn<() => void>() }
}

/** One tile at the stand-ins' size. */
export const STAND_IN_TILE = fakeTile()

/**
 * An upload that records each tile sent and its layer, in place of the GPU.
 * @returns the upload and what it was sent
 */
export function recordingUpload(): TileUpload & { readonly sent: [number, TileImage][] } {
  const sent: [number, TileImage][] = []
  return Object.assign(
    (_tiles: unknown, layer: number, image: TileImage) => {
      sent.push([layer, image])
    },
    { sent }
  )
}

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
    store: createTileStore({ tilePx: STAND_IN_TILE_PX, capacity: 8, upload: recordingUpload() }),
    load: vi.fn<ImageTilesPort['load']>(() => new Promise<TileImage>(() => undefined)),
    landed: vi.fn<() => void>(),
    giveUp: vi.fn<ImageTilesPort['giveUp']>(),
    renewed: vi.fn<ImageTilesPort['renewed']>(),
    now: () => 0,
    frameTiles: 8,
  }
}
