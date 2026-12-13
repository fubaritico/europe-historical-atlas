import { isMapName } from '@europe-historical-atlas/core/data/mapName'
import {
  imageFilePath,
  imagesManifestPath,
  isImageId,
  isImageMime,
  readImagesManifest,
} from '@europe-historical-atlas/core/editor/referenceImageFile'

import { base64OfBytes, bytesOfBase64 } from './base64'
import {
  LOG_TAG,
  answer,
  createBodyMiddleware,
  isFromThisPage,
  isSameMachineRequest,
} from './httpEndpoint'

import type { BinaryFolder } from './diskFolder'
import type { BodyStream, EndpointRequest, EndpointResponse, ResponseSink } from './httpEndpoint'
import type { ImagesManifest } from '@europe-historical-atlas/core/editor/referenceImageFile'

/**
 * The dev server's reference images endpoint (CARTO-697): what keeps a map's plates between two visits, **inside the
 * map's own folder** (the dev, 2026-12-11) — `years/<map>/images.json` and `years/<map>/images/<id>.<png, jpg…>` — so they
 * follow the map when its folder is copied or moved. Git ignores them, and the deploy leaves them out
 * (`site/deploy/assemble`): a plate is rarely the dev's to publish. The folder handed in is the years folder, the year's
 * own endpoint's.
 *
 *   · `GET /__images/<map>` — the manifest, or `null` when the map has none;
 *   · `GET /__images/<map>/<id>` — an image's file, as `{ type, data }`, its type read in the manifest;
 *   · `PUT /__images/<map>/<id>` — keep an image's file;
 *   · `PUT /__images/<map>` — keep the manifest.
 *
 * **The page and the server speak text** (base64), **the disk keeps the image itself** — the file the Finder and Preview
 * open (CARTO-730; it was a JSON of base64 until then, the coder's choice on CARTO-697).
 *
 * **What it refuses, because a writing endpoint is a door** (as the year's): a request that does not come from a page
 * this server served on this machine; a map or an id that could name a path outside its folder; a file that is not an
 * image's type or base64; a manifest `core` does not read. **Every refusal is said**: it answers with its reason and logs
 * a `console.warn` on the server; a failure of the disk is a 500 and a `console.error`.
 */

/** A base64 text: its alphabet and at most two `=`. Never empty. */
const BASE64 = /^[A-Za-z0-9+/]+={0,2}$/

/**
 * The map and the image a request path names: `/<map>` or `/<map>/<id>`, without its query.
 * @param path - the path after the route
 * @returns the two segments, the image `null` for the map's own path
 */
function segmentsOf(path: string | undefined): { map: string; image: string | null } {
  const [withoutQuery = ''] = (path ?? '').split('?')
  const [map = '', image] = withoutQuery.replace(/^\//, '').split('/')
  return { map, image: image === undefined || image === '' ? null : image }
}

/**
 * Refuse a request whose map or image cannot name a path.
 * @param map - the map segment
 * @param image - the image segment, or `null`
 * @returns the refusal, or `null` when both are fine
 */
function refusalOfNames(map: string, image: string | null): EndpointResponse | null {
  if (!isMapName(map)) {
    console.warn(`${LOG_TAG} refused reference images for the map name ${JSON.stringify(map)}`)
    return answer(400, { reason: 'the map name is not one' })
  }
  if (image !== null && !isImageId(image)) {
    console.warn(`${LOG_TAG} refused a reference image id ${JSON.stringify(image)}`)
    return answer(400, { reason: 'the image id is not one' })
  }
  return null
}

/**
 * A map's manifest on disk: `null` when the map has none, or the answer saying it cannot be read.
 * @param folder - where the images live
 * @param map - the map
 * @returns the manifest, `null`, or the 500 to answer
 */
function manifestOnDisk(
  folder: BinaryFolder,
  map: string
): ImagesManifest | null | { refusal: EndpointResponse } {
  const text = folder.read(imagesManifestPath(map))
  if (text === null) return null
  let parsed: unknown
  try {
    parsed = JSON.parse(text)
  } catch {
    parsed = null
  }
  const read = readImagesManifest(parsed)
  if (read.ok) return read.manifest
  console.error(
    `${LOG_TAG} the manifest of the reference images of ${map} cannot be read: ${read.reason}`
  )
  return { refusal: answer(500, { reason: 'the manifest of the images on disk cannot be read' }) }
}

/**
 * Answer a read: the manifest, or an image's file — its type, so its file's name, read in the manifest.
 * @param folder - where the images live
 * @param map - the map
 * @param image - the image, or `null` for the manifest
 * @returns the response
 */
function answerRead(folder: BinaryFolder, map: string, image: string | null): EndpointResponse {
  const manifest = manifestOnDisk(folder, map)
  if (manifest !== null && 'refusal' in manifest) return manifest.refusal
  if (image === null) return answer(200, { manifest })
  const stored = manifest?.images.find((candidate) => candidate.id === image)
  const bytes =
    stored === undefined ? null : folder.readBytes(imageFilePath(map, image, stored.mime))
  if (stored === undefined || bytes === null) {
    // No refusal is silent (`rules/error-handling.md`): the page shows a plate missing, the log says which and why.
    console.warn(
      `${LOG_TAG} no reference image ${image} for ${map}: ${stored === undefined ? 'not in the manifest' : `no file ${imageFilePath(map, image, stored.mime)}`}`
    )
    return answer(404, { reason: 'no such image' })
  }
  return answer(200, { type: stored.mime, data: base64OfBytes(bytes) })
}

/**
 * The type and the bytes of an image's file, or why the body is no image.
 * @param body - the request's body
 * @returns the file, or a refusal
 */
function imageFileOf(
  body: string
): { mime: string; bytes: Uint8Array } | { refusal: EndpointResponse } {
  let parsed: unknown
  try {
    parsed = JSON.parse(body)
  } catch {
    return { refusal: answer(400, { reason: 'the body is not JSON' }) }
  }
  const { type, data } = (parsed ?? {}) as { type?: unknown; data?: unknown }
  if (typeof type !== 'string' || !isImageMime(type))
    return { refusal: answer(400, { reason: 'the file is not of an image type' }) }
  if (typeof data !== 'string' || !BASE64.test(data))
    return { refusal: answer(400, { reason: 'the file is not base64' }) }
  try {
    return { mime: type, bytes: bytesOfBase64(data) }
  } catch {
    // Its alphabet passed, its length did not: no encoder writes it — a refusal, said by the caller.
    return { refusal: answer(400, { reason: 'the file is not base64' }) }
  }
}

/**
 * Keep a file written whole: beside its target first, then renamed into place, so a failure leaves the old one.
 * @param folder - where the images live
 * @param relativePath - the target
 * @param content - its text, or its bytes
 */
function keep(folder: BinaryFolder, relativePath: string, content: string | Uint8Array): void {
  if (typeof content === 'string') folder.write(`${relativePath}.tmp`, content)
  else folder.writeBytes(`${relativePath}.tmp`, content)
  folder.rename(`${relativePath}.tmp`, relativePath)
}

/**
 * Answer a write: an image's file, or the manifest.
 * @param request - the request
 * @param folder - where the images live
 * @param map - the map
 * @param image - the image, or `null` for the manifest
 * @returns the response
 */
function answerWrite(
  request: EndpointRequest,
  folder: BinaryFolder,
  map: string,
  image: string | null
): EndpointResponse {
  if (image !== null) {
    const file = imageFileOf(request.body)
    if ('refusal' in file) {
      console.warn(`${LOG_TAG} refused a reference image file: ${file.refusal.body}`)
      return file.refusal
    }
    keep(folder, imageFilePath(map, image, file.mime), file.bytes)
    return answer(200, { map, image })
  }
  let parsed: unknown
  try {
    parsed = JSON.parse(request.body)
  } catch {
    console.warn(`${LOG_TAG} refused a manifest of reference images that is not JSON`)
    return answer(400, { reason: 'the body is not JSON' })
  }
  const read = readImagesManifest(parsed)
  if (!read.ok) {
    console.warn(`${LOG_TAG} refused a manifest of reference images: ${read.reason}`)
    return answer(400, { reason: read.reason })
  }
  keep(folder, imagesManifestPath(map), JSON.stringify(read.manifest))
  return answer(200, { map, images: read.manifest.images.length })
}

/**
 * Answer one request to the reference images endpoint.
 * @param request - the request, its body already read
 * @param folder - where the images live
 * @returns the response to send
 */
export function handleReferenceImages(
  request: EndpointRequest,
  folder: BinaryFolder
): EndpointResponse {
  const { map, image } = segmentsOf(request.path)
  const reading = request.method === 'GET'
  if (reading ? !isFromThisPage(request) : !isSameMachineRequest(request.host, request.origin)) {
    console.warn(
      `${LOG_TAG} refused reference images from another origin (${String(request.origin)})`
    )
    return answer(403, { reason: 'only the Cartographer served by this machine may keep images' })
  }
  if (!reading && request.method !== 'PUT')
    return answer(405, {
      reason: `${String(request.method)} is not how images are kept — use PUT or GET`,
    })
  const refusal = refusalOfNames(map, image)
  if (refusal !== null) return refusal
  return reading ? answerRead(folder, map, image) : answerWrite(request, folder, map, image)
}

/**
 * The middleware Vite mounts on `REFERENCE_IMAGES_ROUTE`: read the body, cap its size, answer.
 * @param folder - where the images live
 * @returns a Connect middleware
 */
export function createReferenceImagesMiddleware(
  folder: BinaryFolder
): (req: BodyStream, res: ResponseSink) => void {
  return createBodyMiddleware({
    handle: (request) => handleReferenceImages(request, folder),
    failure: 'keeping the images failed on disk',
  })
}
