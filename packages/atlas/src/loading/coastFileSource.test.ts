import { describe, expect, it, vi } from 'vitest'

import { encodeCoast } from '@europe-historical-atlas/core/data/coastFile'

import { NO_COAST_FILE, createFetchCoastFileSource } from './coastFileSource'

import type { CoastlineSegment } from '@europe-historical-atlas/core/data/coastlineSource'
import type { FetchLike } from '@europe-historical-atlas/core/utils/fetchWithin'

/** One segment on a grid of five by five, a half step long. */
const COAST: CoastlineSegment[] = [
  [
    { u: 0.125, v: 0.25 },
    { u: 0.25, v: 0.25 },
  ],
]

/** The coast's file, as the build writes it before gzipping. */
const FILE = encodeCoast(COAST, { width: 5, height: 5 })

/**
 * A transport answering once with the given status.
 * @param status - the answer's status
 * @returns the transport, watched
 */
function answering(status: number): FetchLike & ReturnType<typeof vi.fn> {
  return vi.fn(() => Promise.resolve(new Response(new Uint8Array([9]), { status })))
}

/** The inflation stood in for: the file's bytes, as if gunzipped. */
const inflated = vi.fn(() => Promise.resolve(FILE.slice().buffer))

describe('createFetchCoastFileSource', () => {
  describe('happy path', () => {
    it('fetches the coast at its address, inflates it and reads it', async () => {
      const fetchFile = answering(200)
      const source = createFetchCoastFileSource('/atlas/coast/coast-ab.bin', fetchFile, inflated)
      await expect(source.load()).resolves.toEqual(COAST)
      expect(fetchFile).toHaveBeenCalledWith('/atlas/coast/coast-ab.bin')
    })
  })

  describe('variants', () => {
    it('has no coast when the build wrote none, and fetches nothing', async () => {
      const fetchFile = answering(200)
      const source = createFetchCoastFileSource(null, fetchFile)
      expect(source).toBe(NO_COAST_FILE)
      await expect(source.load()).resolves.toBeNull()
      expect(fetchFile).not.toHaveBeenCalled()
    })
  })

  describe('managed errors', () => {
    it('refuses an answer that is not the file, naming its address and status', async () => {
      const source = createFetchCoastFileSource('/c.bin', answering(404), inflated)
      await expect(source.load()).rejects.toThrow('/c.bin answered 404')
    })

    it('refuses bytes that are not a coast file', async () => {
      const garbage = vi.fn(() => Promise.resolve(new Uint8Array(24).buffer))
      const source = createFetchCoastFileSource('/c.bin', answering(200), garbage)
      await expect(source.load()).rejects.toThrow('not a coast file')
    })
  })

  describe('unmanaged errors', () => {
    it('lets a transport failure through', async () => {
      const fetchFile = vi.fn(() => Promise.reject(new TypeError('Failed to fetch')))
      await expect(createFetchCoastFileSource('/c.bin', fetchFile).load()).rejects.toThrow(
        'Failed to fetch'
      )
    })
  })

  // L5: N/A — one file, read once; what the page does with none or a failure is `stages/coast`'s.
})
