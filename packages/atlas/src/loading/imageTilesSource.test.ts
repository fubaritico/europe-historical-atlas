import { describe, expect, it, vi } from 'vitest'

import { isRecoverableLoadFailure } from '@europe-historical-atlas/core/data/assetError'
import { IMAGE_TILES_VERSION } from '@europe-historical-atlas/core/pipeline/imageTiles'

import { fakeTile } from '../scene/political/imageTiles/testing/tileStandIns'

import {
  createFetchImageTilesSource as createSource,
  missingTilesMessage,
} from './imageTilesSource'

import type { TileDecode } from './imageTilesSource'
import type { FetchLike } from '@europe-historical-atlas/core/utils/fetchWithin'

/** A description as the build writes it. */
const META = {
  version: IMAGE_TILES_VERSION,
  key: 'k',
  cellU: 0.25,
  cellV: 0.25,
  bandKm: 12,
  tiers: [256, 128, 64, 32].map((tileCells) => ({
    tileCells,
    tilePx: 2,
    tilesX: 1,
    tilesY: 1,
    held: [0],
  })),
}

/** A tile as the browser decodes it. */
const PIXELS = fakeTile(2)

/**
 * The browser's decoder, stood in for: a body reading « a tile » is one, anything else is not a picture.
 * @param picture - the body
 * @returns the tile
 */
const decode: TileDecode = async (picture) => {
  if ((await picture.text()) === 'a tile') return PIXELS
  throw new Error('not a PNG')
}

/**
 * The source under test, its decoder the stand-in.
 * @param yearsBase - the folder of years
 * @param fetchFile - the transport
 * @returns the source
 */
const createFetchImageTilesSource = (yearsBase: string, fetchFile: FetchLike) =>
  createSource(yearsBase, fetchFile, decode)

/**
 * A transport answering one response.
 * @param body - the body
 * @param init - its status and type
 * @param init.status - the status
 * @param init.type - the content type
 * @returns the transport, as a spy
 */
function answering(body: BodyInit | null, init: { status?: number; type?: string } = {}) {
  return vi.fn(() =>
    Promise.resolve(
      new Response(body, {
        status: init.status ?? 200,
        headers: init.type === undefined ? {} : { 'content-type': init.type },
      })
    )
  )
}

describe('createFetchImageTilesSource', () => {
  describe('happy path', () => {
    it('reads 1400’s description from its folder', async () => {
      const fetchFile = answering(JSON.stringify(META), { type: 'application/json' })
      const source = createFetchImageTilesSource('/atlas/years', fetchFile)
      await expect(source.meta(1400)).resolves.toEqual(META)
      expect(fetchFile).toHaveBeenCalledWith('/atlas/years/1400/tiles.json')
    })

    it('reads a tile from its tier’s folder, decoded by the browser', async () => {
      const fetchFile = answering('a tile', { type: 'image/png' })
      const source = createFetchImageTilesSource('/atlas/years', fetchFile)
      await expect(source.tile(1400, [3, 5, 7])).resolves.toEqual(PIXELS)
      expect(fetchFile).toHaveBeenCalledWith('/atlas/years/1400/tiles/3/5-7.png')
    })
  })

  describe('variants', () => {
    // The dev server answers a path it does not hold with its own page.
    it('reads the dev server’s page for a description it does not hold as no description', async () => {
      const source = createFetchImageTilesSource(
        '/years',
        answering('<html></html>', { type: 'text/html' })
      )
      await expect(source.meta(1400)).rejects.toThrow(missingTilesMessage(1400))
    })
  })

  describe('managed errors', () => {
    // The dev, 2026-12-14: a map without its tiles is not shown, the command that paints them named.
    it('fails a year with no description, naming the command that paints it', async () => {
      const source = createFetchImageTilesSource('/years', answering(null, { status: 404 }))
      await expect(source.meta(1400)).rejects.toThrow('pnpm bake:year 1400')
    })

    it('says a tile not there is unreadable — it will not come on another try', async () => {
      const source = createFetchImageTilesSource('/years', answering(null, { status: 404 }))
      await expect(source.tile(1400, [0, 0, 0])).rejects.toMatchObject({ kind: 'unreadable' })
    })

    it('says a tile the host failed to serve is the network’s — it may come on another try', async () => {
      const source = createFetchImageTilesSource('/years', answering(null, { status: 503 }))
      await expect(source.tile(1400, [0, 0, 0])).rejects.toMatchObject({ kind: 'network' })
    })

    it('says a tile never fetched is the network’s', async () => {
      const source = createFetchImageTilesSource('/years', () =>
        Promise.reject(new TypeError('Failed to fetch'))
      )
      await expect(source.tile(1400, [0, 0, 0])).rejects.toMatchObject({ kind: 'network' })
    })
  })

  describe('unmanaged errors', () => {
    it('says a tile that is not a PNG is unreadable', async () => {
      const source = createFetchImageTilesSource(
        '/years',
        answering('not a picture', { type: 'image/png' })
      )
      await expect(source.tile(1400, [0, 0, 0])).rejects.toMatchObject({ kind: 'unreadable' })
    })

    it('refuses a description of another version', async () => {
      const source = createFetchImageTilesSource(
        '/years',
        answering(JSON.stringify({ ...META, version: 99 }), { type: 'application/json' })
      )
      await expect(source.meta(1400)).rejects.toThrow('version 99')
    })

    it('fails a description the host failed to serve, recoverable, its status said', async () => {
      const source = createFetchImageTilesSource('/years', answering(null, { status: 503 }))
      const error: unknown = await source.meta(1400).catch((thrown: unknown) => thrown)
      expect([String(error), isRecoverableLoadFailure(error)]).toEqual([
        expect.stringContaining('HTTP 503'),
        true,
      ])
    })

    it('fails a description that is missing for good, never offered again', async () => {
      const source = createFetchImageTilesSource('/years', answering(null, { status: 404 }))
      const error: unknown = await source.meta(1400).catch((thrown: unknown) => thrown)
      expect(isRecoverableLoadFailure(error)).toBe(false)
    })

    it('fails a description that is not JSON as a file that cannot be read, never retried', async () => {
      const source = createFetchImageTilesSource(
        '/years',
        answering('{ not json', { type: 'application/json' })
      )
      const error: unknown = await source.meta(1400).catch((thrown: unknown) => thrown)
      expect([String(error), isRecoverableLoadFailure(error)]).toEqual([
        expect.stringContaining('not JSON'),
        false,
      ])
    })
  })

  // L5: the dev server's own page for a tile — the variant above for the description; a tile is checked by its type.
  describe('edge cases', () => {
    it('reads the dev server’s page for a tile it does not hold as no tile', async () => {
      const source = createFetchImageTilesSource(
        '/years',
        answering('<html></html>', { type: 'text/html' })
      )
      await expect(source.tile(1400, [0, 0, 0])).rejects.toMatchObject({ kind: 'unreadable' })
    })
  })
})
