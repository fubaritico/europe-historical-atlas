import { afterEach, describe, expect, it, vi } from 'vitest'

import { placeReferenceImage } from '@europe-historical-atlas/core/editor/referenceImage'
import { manifestOf } from '@europe-historical-atlas/core/editor/referenceImageFile'

import { handleReferenceImages } from './referenceImagesEndpoint'

import type { BinaryFolder } from './diskFolder'
import type { EndpointRequest } from './httpEndpoint'

afterEach(() => {
  vi.restoreAllMocks()
})

/**
 * A folder in memory, text and bytes in one map, as a disk holds them.
 * @returns the folder and its files
 */
function memory() {
  const files = new Map<string, string | Uint8Array>()
  const folder: BinaryFolder = {
    read: (path) => {
      const content = files.get(path)
      return typeof content === 'string' ? content : null
    },
    write: (path, text) => {
      files.set(path, text)
    },
    readBytes: (path) => {
      const content = files.get(path)
      return content instanceof Uint8Array ? content : null
    },
    writeBytes: (path, bytes) => {
      files.set(path, bytes)
    },
    rename: (from, to) => {
      const content = files.get(from)
      if (content === undefined) throw new Error(`no ${from}`)
      files.set(to, content)
      files.delete(from)
    },
  }
  return { folder, files }
}

/** The eight bytes `iVBORw0KGgo=` stands for: a PNG's signature. */
const PNG_SIGNATURE = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])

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
      const { folder, files } = memory()
      files.set('1400/images.json', MANIFEST)
      const put = handleReferenceImages(request('PUT', '/1400/a-1', FILE), folder)
      const got = handleReferenceImages(request('GET', '/1400/a-1'), folder)

      expect(put.status).toBe(200)
      expect(JSON.parse(got.body)).toEqual({ type: 'image/png', data: 'iVBORw0KGgo=' })
    })

    // CARTO-730, the dev, 2026-12-13: « dans le répertoire image d'une carte, c'est des JSON et pas des images ».
    it('keeps the image itself on disk, by its type’s extension — never a JSON of base64', () => {
      const { folder, files } = memory()
      handleReferenceImages(request('PUT', '/1400/a-1', FILE), folder)
      handleReferenceImages(
        request('PUT', '/1400/b-2', JSON.stringify({ type: 'image/jpeg', data: '/9j/4A==' })),
        folder
      )

      expect(files.get('1400/images/a-1.png')).toEqual(PNG_SIGNATURE)
      expect(files.get('1400/images/b-2.jpg')).toEqual(new Uint8Array([0xff, 0xd8, 0xff, 0xe0]))
      expect([...files.keys()].some((path) => path.endsWith('.json'))).toBe(false)
    })

    // Review QUAL-002: a read finds the file by the type the manifest records, not by `.png`.
    it('gives back a JPEG the manifest lists, from its `.jpg`, with its type', () => {
      const { folder, files } = memory()
      files.set(
        '1400/images.json',
        JSON.stringify(
          manifestOf(
            [placeReferenceImage('b-2', 'plate.jpg', { width: 10, height: 10 }, [0, 0], 1)],
            () => 'image/jpeg'
          )
        )
      )
      files.set('1400/images/b-2.jpg', new Uint8Array([0xff, 0xd8, 0xff, 0xe0]))

      expect(JSON.parse(handleReferenceImages(request('GET', '/1400/b-2'), folder).body)).toEqual({
        type: 'image/jpeg',
        data: '/9j/4A==',
      })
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

    it('answers 404 for an image the manifest does not list, its file there or not', () => {
      const { folder, files } = memory()
      files.set('1400/images.json', MANIFEST)
      files.set('1400/images/zz.png', PNG_SIGNATURE)

      expect(handleReferenceImages(request('GET', '/1400/zz'), folder).status).toBe(404)
    })

    it('answers 404 for an image the manifest lists whose file is gone', () => {
      const { folder, files } = memory()
      files.set('1400/images.json', MANIFEST)

      expect(handleReferenceImages(request('GET', '/1400/a-1'), folder).status).toBe(404)
    })

    it('ignores a query string', () => {
      const { folder, files } = memory()
      files.set('1400/images.json', MANIFEST)
      handleReferenceImages(request('PUT', '/1400/a-1', FILE), folder)

      expect(handleReferenceImages(request('GET', '/1400/a-1?x=1'), folder).status).toBe(200)
    })

    it('writes beside the target first and renames, leaving no temporary file', () => {
      const { folder, files } = memory()
      handleReferenceImages(request('PUT', '/1400/a-1', FILE), folder)

      expect([...files.keys()]).toEqual(['1400/images/a-1.png'])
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
      expect(files.get('1400/images/images.png')).toEqual(PNG_SIGNATURE)
    })

    it.each([
      ['a body that is not JSON', 'nope'],
      ['a file that is no image type', JSON.stringify({ type: 'text/html', data: 'AAAA' })],
      ['data that is not base64', JSON.stringify({ type: 'image/png', data: '<script>' })],
      ['empty data', JSON.stringify({ type: 'image/png', data: '' })],
      ['base64 of a length no encoder writes', JSON.stringify({ type: 'image/png', data: 'A' })],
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

    it('says an image asked for while the manifest on disk cannot be read, and answers 500', () => {
      const error = vi.spyOn(console, 'error').mockImplementation(() => undefined)
      const { folder, files } = memory()
      files.set('1400/images.json', '{broken')

      expect(handleReferenceImages(request('GET', '/1400/a-1'), folder).status).toBe(500)
      expect(error).toHaveBeenCalledOnce()
    })

    it('lets a failing disk propagate, for the middleware to answer 500', () => {
      const folder: BinaryFolder = {
        read: () => null,
        write: () => undefined,
        readBytes: () => null,
        writeBytes: () => {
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
