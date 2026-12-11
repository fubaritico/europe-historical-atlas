import { z } from 'zod'

import { isConvexQuad } from './imageGeometry'
import { isMeshable } from './imageMesh'

import type { ImageWarp } from './imageWarp'
import type { ReferenceImage } from './referenceImage'

/**
 * How the reference images of a map are kept between two visits (CARTO-697): a **manifest** — each image's facts and the
 * type of its file — and one file of pixels an image, **inside the map's own folder** (`years/<map>/images.json` and
 * `years/<map>/images/<id>.json`), so they follow the map when its folder is copied or moved (the dev, 2026-12-11). Git
 * ignores them and the deploy leaves them out: a plate is rarely the dev's to publish. One definition, read by the page that writes and reads it and by the
 * dev server that checks what it is handed, so the two never disagree on what a manifest may hold.
 */

/** An image's id as a file name: letters, digits and `-`, 64 at most — no `/`, no `.`, so a path built from it stays put. */
const IMAGE_ID = /^[A-Za-z0-9-]{1,64}$/

/** A file's type: `image/` and a subtype of letters, digits and `.+-`. */
const IMAGE_MIME = /^image\/[A-Za-z0-9.+-]{1,40}$/

/** The manifest's file name in a map's folder. */
export const IMAGES_MANIFEST_FILE = 'images.json'

/** The folder of an image's files in a map's folder — a folder of its own, so no id can name a file of the map. */
export const IMAGES_FOLDER = 'images'

/**
 * Where a map's manifest is, under the years folder.
 * @param map - the map's name
 * @returns the path
 */
export function imagesManifestPath(map: string): string {
  return `${map}/${IMAGES_MANIFEST_FILE}`
}

/**
 * Where an image's file is, under the years folder.
 * @param map - the map's name
 * @param id - the image's id
 * @returns the path
 */
export function imageFilePath(map: string, id: string): string {
  return `${map}/${IMAGES_FOLDER}/${id}.json`
}

/**
 * Whether a text may name an image on disk.
 * @param id - the text
 * @returns `true` for letters, digits and `-`, 64 at most
 */
export function isImageId(id: string): boolean {
  return IMAGE_ID.test(id)
}

/**
 * Whether a text is the type of an image file.
 * @param mime - the text
 * @returns `true` for `image/…`
 */
export function isImageMime(mime: string): boolean {
  return IMAGE_MIME.test(mime)
}

/** A finite number. */
const finite = z.number().refine(Number.isFinite)

/** A corner: two finite numbers. */
const corner = z.tuple([finite, finite])

/** A percentage of an envelope: −100 to 100. */
const percent = finite.refine((n) => n >= -100 && n <= 100)

/** An envelope (EHA-699): an arc or a cone, each with its own values. */
const storedWarp = z.discriminatedUnion('style', [
  z.strictObject({
    style: z.literal('arc'),
    axis: z.enum(['horizontal', 'vertical']),
    bend: percent,
    horizontal: percent,
    vertical: percent,
  }),
  z.strictObject({ style: z.literal('cone'), curvature: percent, centre: percent }),
])

/** One image of the manifest. */
const storedImage = z.strictObject({
  id: z.string().regex(IMAGE_ID),
  name: z.string().min(1).max(260),
  mime: z.string().regex(IMAGE_MIME),
  natural: z.strictObject({
    width: finite.refine((n) => n > 0),
    height: finite.refine((n) => n > 0),
  }),
  corners: z.tuple([corner, corner, corner, corner]).refine(isConvexQuad),
  warp: storedWarp.optional(),
  opacity: finite.refine((n) => n >= 0 && n <= 100),
})

/** The manifest: its version and its images, back to front. */
const manifest = z.strictObject({
  version: z.literal(1),
  images: z.array(storedImage).max(200),
})

/** One image of the manifest: a reference image and the type of its file. */
export type StoredImage = z.infer<typeof storedImage>

/** What is written beside a map. */
export type ImagesManifest = z.infer<typeof manifest>

/** What reading a manifest answers. */
export type ManifestReading = { ok: true; manifest: ImagesManifest } | { ok: false; reason: string }

/**
 * Read a manifest, refusing what is not one.
 * @param raw - what was parsed from the file or the request
 * @returns the manifest, or the reason it is refused
 */
export function readImagesManifest(raw: unknown): ManifestReading {
  const result = manifest.safeParse(raw)
  if (result.success) {
    const unmeshable = result.data.images.find((stored) => !isMeshable(imageOfStored(stored)))
    if (unmeshable !== undefined) {
      return {
        ok: false,
        reason: `not a manifest of reference images (${unmeshable.id}: its corners cannot carry its envelope)`,
      }
    }
    return { ok: true, manifest: result.data }
  }
  const issue = result.error.issues[0]
  const where = issue === undefined ? '' : ` (${issue.path.join('.')}: ${issue.message})`
  return { ok: false, reason: `not a manifest of reference images${where}` }
}

/**
 * The manifest of some images.
 * @param images - the images, back to front
 * @param mimeOf - the type of each one's file, by id
 * @returns the manifest
 */
export function manifestOf(
  images: readonly ReferenceImage[],
  mimeOf: (id: string) => string
): ImagesManifest {
  return {
    version: 1,
    images: images.map((image) => ({
      id: image.id,
      name: image.name,
      mime: mimeOf(image.id),
      natural: { ...image.natural },
      corners: image.corners.map(([x, y]) => [x, y]) as StoredImage['corners'],
      ...(image.warp === undefined ? {} : { warp: { ...image.warp } }),
      opacity: image.opacity,
    })),
  }
}

/**
 * The reference image a stored one stands for.
 * @param stored - the manifest's entry
 * @returns the image
 */
export function imageOfStored(stored: StoredImage): ReferenceImage {
  return {
    id: stored.id,
    name: stored.name,
    natural: stored.natural,
    corners: stored.corners,
    ...(stored.warp === undefined ? {} : { warp: stored.warp satisfies ImageWarp }),
    opacity: stored.opacity,
  }
}
