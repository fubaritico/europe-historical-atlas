import { describe, expect, it, vi } from 'vitest'

import { isRecoverableLoadFailure } from '@europe-historical-atlas/core/data/assetError'
import { IMAGE_TILES_VERSION } from '@europe-historical-atlas/core/pipeline/imageTiles'

import { createFetchImageTilesSource, missingTilesMessage } from './imageTilesSource'

// The PNG reader is the build's round trip's to test (`bake/png.test.ts`, under Node, where a picture is encoded): here
// a body of the right type stands for a tile's pixels, and a body that is not, for a file that is not a tile.
vi.mock('../scene/political/imageTiles/pngRgba', () => ({
  pngRgba: (bytes: Uint8Array, where: string) =>
    new TextDecoder().decode(bytes) === 'a tile'
      ? Promise.resolve({ width: 2, height: 2, pixels: PIXELS })
      : Promise.reject(new Error(`${where}: not a PNG`)),
}))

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

/** A tile's pixels: two by two, every byte its own — hoisted, the PNG reader's stand-in reads it. */
const { PIXELS } = vi.hoisted(() => ({ PIXELS: Uint8Array.from({ length: 16 }, (_, i) => i * 10) }))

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

    it('reads a tile’s pixels byte for byte from its tier’s folder', async () => {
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
