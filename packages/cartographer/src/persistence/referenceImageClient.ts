import { readImagesManifest } from '@europe-historical-atlas/core/editor/referenceImageFile'

import type { ImagesManifest } from '@europe-historical-atlas/core/editor/referenceImageFile'

/**
 * The page's side of the reference images' endpoint (CARTO-697, `devServer/referenceImagesEndpoint.ts`): keep a map's
 * images and manifest, and read them back. The endpoint speaks text, so a file travels as base64 inside a small JSON.
 */

/** `fetch`, reduced to what the client calls. */
export type FetchLike = (
  url: string,
  init?: { method?: string; headers?: Record<string, string>; body?: string }
) => Promise<{ ok: boolean; status: number; text: () => Promise<string> }>

/** The page's side of the endpoint. */
export interface ReferenceImageClient {
  /**
   * The manifest kept for a map.
   * @param map - the map's name
   * @returns the manifest, or `null` when the map has none
   * @throws when the server refuses or answers what is not a manifest
   */
  readManifest: (map: string) => Promise<ImagesManifest | null>
  /**
   * An image's file.
   * @param map - the map's name
   * @param id - the image's id
   * @returns the file
   * @throws when the server has none or answers what is not a file
   */
  readFile: (map: string, id: string) => Promise<Blob>
  /**
   * Keep an image's file.
   * @param map - the map's name
   * @param id - the image's id
   * @param file - the file
   * @throws when the server refuses
   */
  writeFile: (map: string, id: string, file: Blob) => Promise<void>
  /**
   * Keep a map's manifest.
   * @param map - the map's name
   * @param manifest - what to keep
   * @throws when the server refuses
   */
  writeManifest: (map: string, manifest: ImagesManifest) => Promise<void>
}

/**
 * A file as base64 text.
 * @param file - the file
 * @returns its bytes in base64
 * @throws when the file cannot be read
 */
export function toBase64(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => {
      const url = reader.result
      if (typeof url !== 'string') reject(new Error('the file was not read as text'))
      else resolve(url.slice(url.indexOf(',') + 1))
    }
    reader.onerror = () => {
      reject(new Error('the file could not be read'))
    }
    reader.readAsDataURL(file)
  })
}

/**
 * A file from base64 text.
 * @param data - the bytes in base64
 * @param type - the file's type
 * @returns the file
 */
export function fromBase64(data: string, type: string): Blob {
  const bytes = Uint8Array.from(atob(data), (char) => char.charCodeAt(0))
  return new Blob([bytes], { type })
}

/**
 * Build the client over a `fetch` and the endpoint's route.
 * @param fetchIt - `fetch`, or a stand-in
 * @param route - where the endpoint is mounted (`REFERENCE_IMAGES_ROUTE`)
 * @returns the client
 */
export function createReferenceImageClient(
  fetchIt: FetchLike,
  route: string
): ReferenceImageClient {
  const ask = async (
    path: string,
    init?: { method: string; body: string }
  ): Promise<{ status: number; text: string }> => {
    const response = await fetchIt(`${route}/${path}`, {
      ...init,
      ...(init === undefined ? {} : { headers: { 'content-type': 'application/json' } }),
    })
    const text = await response.text()
    if (!response.ok && response.status !== 404)
      throw new Error(`the images' endpoint answered ${String(response.status)}: ${text}`)
    return { status: response.status, text }
  }
  return {
    readManifest: async (map) => {
      const { text } = await ask(encodeURIComponent(map))
      const { manifest } = JSON.parse(text) as { manifest: unknown }
      if (manifest === null) return null
      const read = readImagesManifest(manifest)
      if (!read.ok) throw new Error(read.reason)
      return read.manifest
    },
    readFile: async (map, id) => {
      const { status, text } = await ask(`${encodeURIComponent(map)}/${encodeURIComponent(id)}`)
      if (status === 404) throw new Error(`the file of the image ${id} is not on disk`)
      const { type, data } = JSON.parse(text) as { type: string; data: string }
      return fromBase64(data, type)
    },
    writeFile: async (map, id, file) => {
      await ask(`${encodeURIComponent(map)}/${encodeURIComponent(id)}`, {
        method: 'PUT',
        body: JSON.stringify({ type: file.type, data: await toBase64(file) }),
      })
    },
    writeManifest: async (map, manifest) => {
      await ask(encodeURIComponent(map), { method: 'PUT', body: JSON.stringify(manifest) })
    },
  }
}
