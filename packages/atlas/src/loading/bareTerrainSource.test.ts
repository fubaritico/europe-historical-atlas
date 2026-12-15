import { describe, expect, it, vi } from 'vitest'

import { NO_BARE_TERRAIN, createFetchBareTerrainSource } from './bareTerrainSource'

import type { FetchLike } from '@europe-historical-atlas/core/utils/fetchWithin'

/** A decoded picture — jsdom has no `createImageBitmap`. */
const PICTURE = { width: 4, height: 2, close: vi.fn() } as unknown as ImageBitmap

/**
 * A transport answering once with the given status.
 * @param status - the answer's status
 * @returns the transport, watched
 */
function answering(status: number): FetchLike & ReturnType<typeof vi.fn> {
  return vi.fn(() => Promise.resolve(new Response(new Uint8Array([1, 2, 3]), { status })))
}

describe('createFetchBareTerrainSource', () => {
  describe('happy path', () => {
    it('fetches the picture at its address and decodes its bytes', async () => {
      const fetchFile = answering(200)
      const decode = vi.fn(() => Promise.resolve(PICTURE))
      const source = createFetchBareTerrainSource('/atlas/terrain/bare-ab.webp', fetchFile, decode)
      await expect(source.load()).resolves.toBe(PICTURE)
      expect(fetchFile).toHaveBeenCalledWith('/atlas/terrain/bare-ab.webp')
      const blob = (decode.mock.calls[0] as unknown as [Blob])[0]
      expect(blob.size).toBe(3)
    })
  })

  describe('variants', () => {
    it('has no picture when the build wrote none, and fetches nothing', async () => {
      const fetchFile = answering(200)
      const source = createFetchBareTerrainSource(null, fetchFile)
      expect(source).toBe(NO_BARE_TERRAIN)
      await expect(source.load()).resolves.toBeNull()
      expect(fetchFile).not.toHaveBeenCalled()
    })
  })

  describe('managed errors', () => {
    it('refuses an answer that is not the picture, naming its address and status', async () => {
      const decode = vi.fn(() => Promise.resolve(PICTURE))
      const source = createFetchBareTerrainSource('/t.webp', answering(404), decode)
      await expect(source.load()).rejects.toThrow('/t.webp answered 404')
      expect(decode).not.toHaveBeenCalled()
    })
  })

  describe('unmanaged errors', () => {
    it('lets a transport failure through', async () => {
      const fetchFile = vi.fn(() => Promise.reject(new TypeError('Failed to fetch')))
      const source = createFetchBareTerrainSource('/t.webp', fetchFile)
      await expect(source.load()).rejects.toThrow('Failed to fetch')
    })

    it('lets a picture the browser cannot decode through', async () => {
      const decode = vi.fn(() =>
        Promise.reject(new DOMException('cannot decode', 'InvalidStateError'))
      )
      const source = createFetchBareTerrainSource('/t.webp', answering(200), decode)
      await expect(source.load()).rejects.toThrow('cannot decode')
    })
  })

  // L5: N/A — one file, read once; what the page does with none or a failure is `stages/bareTerrain`'s.
})
