import { afterEach, describe, expect, it, vi } from 'vitest'

import { placeReferenceImage } from '@europe-historical-atlas/core/editor/referenceImage'
import { manifestOf } from '@europe-historical-atlas/core/editor/referenceImageFile'

import { handleReferenceImages } from './referenceImagesEndpoint'

import type { DiskFolder } from './diskFolder'
import type { EndpointRequest } from './httpEndpoint'

afterEach(() => {
  vi.restoreAllMocks()
})

/**
 * A folder in memory.
 * @returns the folder and its files
 */
function memory() {
  const files = new Map<string, string>()
  const folder: DiskFolder = {
    read: (path) => files.get(path) ?? null,
    write: (path, text) => {
      files.set(path, text)
    },
    rename: (from, to) => {
      const text = files.get(from)
      if (text === undefined) throw new Error(`no ${from}`)
      files.set(to, text)
      files.delete(from)
    },
  }
  return { folder, files }
}

/**
 * A request from the page this server served.
 * @param method - the method
 * @param path - the path after the route
 * @param body - the body
 * @returns the request
 */
function request(method: string, path: string, body = ''): EndpointRequest {
  return method === 'GET'
    ? { method, path, host: 'localhost:5174', origin: undefined, body }
    : { method, path, host: 'localhost:5174', origin: 'http://localhost:5174', body }
}

const FILE = JSON.stringify({ type: 'image/png', data: 'iVBORw0KGgo=' })
const MANIFEST = JSON.stringify(
  manifestOf(
    [placeReferenceImage('a-1', 'plate.png', { width: 10, height: 10 }, [0, 0], 1)],
    () => 'image/png'
  )
)

describe('reference images endpoint', () => {
  describe('happy path', () => {
    it('keeps an image’s file and gives it back as it was', () => {
      const { folder } = memory()
      const put = handleReferenceImages(request('PUT', '/1400/a-1', FILE), folder)
      const got = handleReferenceImages(request('GET', '/1400/a-1'), folder)

      expect(put.status).toBe(200)
      expect(JSON.parse(got.body)).toEqual({ type: 'image/png', data: 'iVBORw0KGgo=' })
    })

    it('keeps a manifest and gives it back', () => {
      const { folder } = memory()
      expect(handleReferenceImages(request('PUT', '/1400', MANIFEST), folder).status).toBe(200)

      const got = JSON.parse(handleReferenceImages(request('GET', '/1400'), folder).body) as {
        manifest: { images: { id: string }[] }
      }

      expect(got.manifest.images.map((image) => image.id)).toEqual(['a-1'])
    })
  })

  describe('variants', () => {
    it('says null for a map that has no manifest', () => {
      expect(
        JSON.parse(handleReferenceImages(request('GET', '/1400'), memory().folder).body)
      ).toEqual({
        manifest: null,
      })
    })

    it('answers 404 for an image that is not there', () => {
      expect(handleReferenceImages(request('GET', '/1400/zz'), memory().folder).status).toBe(404)
    })

    it('ignores a query string', () => {
      const { folder } = memory()
      handleReferenceImages(request('PUT', '/1400/a-1', FILE), folder)

      expect(handleReferenceImages(request('GET', '/1400/a-1?x=1'), folder).status).toBe(200)
    })

    it('writes beside the target first and renames, leaving no temporary file', () => {
      const { folder, files } = memory()
      handleReferenceImages(request('PUT', '/1400/a-1', FILE), folder)

      expect([...files.keys()]).toEqual(['1400/images/a-1.json'])
    })
  })

  describe('managed errors', () => {
    it('refuses a write from another origin, says so, and writes nothing', () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
      const { folder, files } = memory()
      const response = handleReferenceImages(
        { ...request('PUT', '/1400/a-1', FILE), origin: 'http://evil.example' },
        folder
      )

      expect(response.status).toBe(403)
      expect(files.size).toBe(0)
      expect(warn).toHaveBeenCalled()
    })

    it('refuses a read from a host that is not this machine', () => {
      vi.spyOn(console, 'warn').mockImplementation(() => undefined)
      const response = handleReferenceImages(
        { ...request('GET', '/1400'), host: 'evil.example' },
        memory().folder
      )

      expect(response.status).toBe(403)
    })

    it('refuses a method that is no read nor write', () => {
      expect(handleReferenceImages(request('DELETE', '/1400/a-1'), memory().folder).status).toBe(
        405
      )
    })

    it.each([
      ['a map name that climbs out', '/..'],
      ['a map name with a slash encoded', '/a%2Fb'],
      ['a map name with a space', '/a b'],
    ])('refuses %s', (_name, path) => {
      vi.spyOn(console, 'warn').mockImplementation(() => undefined)

      expect(handleReferenceImages(request('GET', path), memory().folder).status).toBe(400)
    })

    it('refuses an image id that could name a path', () => {
      vi.spyOn(console, 'warn').mockImplementation(() => undefined)

      expect(handleReferenceImages(request('PUT', '/1400/a.b', FILE), memory().folder).status).toBe(
        400
      )
    })

    it('keeps an image called like the manifest’s file in the images’ folder, the manifest untouched', () => {
      const { folder, files } = memory()
      files.set('1400/images.json', MANIFEST)

      expect(handleReferenceImages(request('PUT', '/1400/images', FILE), folder).status).toBe(200)
      expect(files.get('1400/images.json')).toBe(MANIFEST)
      expect(files.get('1400/images/images.json')).toBe(FILE)
    })

    it.each([
      ['a body that is not JSON', 'nope'],
      ['a file that is no image type', JSON.stringify({ type: 'text/html', data: 'AAAA' })],
      ['data that is not base64', JSON.stringify({ type: 'image/png', data: '<script>' })],
      ['empty data', JSON.stringify({ type: 'image/png', data: '' })],
      ['no data', JSON.stringify({ type: 'image/png' })],
    ])('refuses an image file with %s, and keeps nothing', (_name, body) => {
      vi.spyOn(console, 'warn').mockImplementation(() => undefined)
      const { folder, files } = memory()

      expect(handleReferenceImages(request('PUT', '/1400/a-1', body), folder).status).toBe(400)
      expect(files.size).toBe(0)
    })

    it('refuses a manifest core does not read, and keeps nothing', () => {
      vi.spyOn(console, 'warn').mockImplementation(() => undefined)
      const { folder, files } = memory()

      expect(
        handleReferenceImages(
          request('PUT', '/1400', JSON.stringify({ version: 9, images: [] })),
          folder
        ).status
      ).toBe(400)
      expect(files.size).toBe(0)
    })
  })

  describe('unmanaged errors', () => {
    it('says a manifest on disk that cannot be read, in the log, and answers 500', () => {
      const error = vi.spyOn(console, 'error').mockImplementation(() => undefined)
      const { folder, files } = memory()
      files.set('1400/images.json', '{broken')

      expect(handleReferenceImages(request('GET', '/1400'), folder).status).toBe(500)
      expect(error).toHaveBeenCalledOnce()
    })

    it('lets a failing disk propagate, for the middleware to answer 500', () => {
      const folder: DiskFolder = {
        read: () => null,
        write: () => {
          throw new Error('ENOSPC')
        },
        rename: () => undefined,
      }

      expect(() => handleReferenceImages(request('PUT', '/1400/a-1', FILE), folder)).toThrow(
        'ENOSPC'
      )
    })
  })
})
