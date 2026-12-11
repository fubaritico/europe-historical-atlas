import { describe, expect, it } from 'vitest'

import { placeReferenceImage } from '@europe-historical-atlas/core/editor/referenceImage'
import { manifestOf } from '@europe-historical-atlas/core/editor/referenceImageFile'

import { createReferenceImageClient, fromBase64, toBase64 } from './referenceImageClient'

import type { FetchLike } from './referenceImageClient'

/**
 * A `fetch` that records its calls and answers what it is told.
 * @param status - the status to answer
 * @param body - the body to answer
 * @returns the fetch and what it was asked
 */
function fetching(status: number, body: unknown) {
  const asked: { url: string; method: string; body: string | undefined }[] = []
  const fetchIt: FetchLike = (url, init) => {
    asked.push({ url, method: init?.method ?? 'GET', body: init?.body })
    return Promise.resolve({
      ok: status >= 200 && status < 300,
      status,
      text: () => Promise.resolve(typeof body === 'string' ? body : JSON.stringify(body)),
    })
  }
  return { fetchIt, asked }
}

/** A `fetch` that cannot reach the server. */
const OFFLINE: FetchLike = () => Promise.reject(new Error('offline'))

const MANIFEST = manifestOf(
  [placeReferenceImage('a-1', 'plate.png', { width: 10, height: 10 }, [0, 0], 1)],
  () => 'image/png'
)

describe('base64', () => {
  it('goes round a file’s bytes, every byte value included, and its type', async () => {
    const bytes = Uint8Array.from({ length: 256 }, (_, index) => index)
    const text = await toBase64(new File([bytes], 'x.png', { type: 'image/png' }))
    const back = fromBase64(text, 'image/png')

    expect(await toBase64(back)).toBe(text)
    expect(back.size).toBe(256)
    expect(back.type).toBe('image/png')
  })

  it('writes the standard alphabet, the one the endpoint reads', async () => {
    expect(await toBase64(new File(['hi'], 'x.txt'))).toBe('aGk=')
  })
})

describe('createReferenceImageClient', () => {
  describe('happy path', () => {
    it('reads the manifest kept for a map', async () => {
      const { fetchIt, asked } = fetching(200, { manifest: MANIFEST })
      const manifest = await createReferenceImageClient(fetchIt, '/__images').readManifest('1400')

      expect(manifest?.images.map((image) => image.id)).toEqual(['a-1'])
      expect(asked).toEqual([{ url: '/__images/1400', method: 'GET', body: undefined }])
    })

    it('keeps a file as base64 with its type, under the map and the id', async () => {
      const { fetchIt, asked } = fetching(200, { map: '1400', image: 'a-1' })
      await createReferenceImageClient(fetchIt, '/__images').writeFile(
        '1400',
        'a-1',
        new File(['hi'], 'p.png', { type: 'image/png' })
      )

      expect(asked[0]?.url).toBe('/__images/1400/a-1')
      expect(asked[0]?.method).toBe('PUT')
      expect(JSON.parse(asked[0]?.body ?? '{}')).toEqual({ type: 'image/png', data: 'aGk=' })
    })

    it('keeps a manifest', async () => {
      const { fetchIt, asked } = fetching(200, {})
      await createReferenceImageClient(fetchIt, '/__images').writeManifest('1400', MANIFEST)

      expect(asked[0]).toMatchObject({ url: '/__images/1400', method: 'PUT' })
      expect(JSON.parse(asked[0]?.body ?? '{}')).toEqual(MANIFEST)
    })

    it('reads a file back as it was kept', async () => {
      const { fetchIt } = fetching(200, { type: 'image/png', data: 'aGk=' })
      const file = await createReferenceImageClient(fetchIt, '/__images').readFile('1400', 'a-1')

      expect(await file.text()).toBe('hi')
      expect(file.type).toBe('image/png')
    })
  })

  describe('variants', () => {
    it('answers null for a map with no manifest', async () => {
      const { fetchIt } = fetching(200, { manifest: null })

      expect(await createReferenceImageClient(fetchIt, '/__images').readManifest('1400')).toBeNull()
    })

    it('encodes a map name and an id into the address', async () => {
      const { fetchIt, asked } = fetching(200, { manifest: null })
      await createReferenceImageClient(fetchIt, '/__images').readManifest('a b')

      expect(asked[0]?.url).toBe('/__images/a%20b')
    })
  })

  describe('managed errors', () => {
    it('throws what the server refused, with its status', async () => {
      const { fetchIt } = fetching(403, { reason: 'no' })

      await expect(
        createReferenceImageClient(fetchIt, '/__images').writeManifest('1400', MANIFEST)
      ).rejects.toThrow(/403/)
    })

    it('throws for an image file the server does not have', async () => {
      const { fetchIt } = fetching(404, { reason: 'no such image' })

      await expect(
        createReferenceImageClient(fetchIt, '/__images').readFile('1400', 'a-1')
      ).rejects.toThrow(/not on disk/)
    })

    it('throws for a manifest that is no manifest', async () => {
      const { fetchIt } = fetching(200, { manifest: { version: 9 } })

      await expect(
        createReferenceImageClient(fetchIt, '/__images').readManifest('1400')
      ).rejects.toThrow(/not a manifest/)
    })
  })

  describe('unmanaged errors', () => {
    it('lets a failing network propagate', async () => {
      await expect(
        createReferenceImageClient(OFFLINE, '/__images').readManifest('1400')
      ).rejects.toThrow('offline')
    })
  })
})
