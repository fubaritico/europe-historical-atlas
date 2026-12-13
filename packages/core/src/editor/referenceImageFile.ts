import { z } from 'zod'

import { isConvexQuad } from './imageGeometry'
import { isMeshable } from './imageMesh'

import type { ImageWarp } from './imageWarp'
import type { ReferenceImage } from './referenceImage'

/**
 * How the reference images of a map are kept between two visits (CARTO-697): a **manifest** — each image's facts and the
 * type of its file — and one file of pixels an image, **inside the map's own folder** (`years/<map>/images.json` and
 * `years/<map>/images/<id>.<png, jpg…>`), so they follow the map when its folder is copied or moved (the dev, 2026-12-11). Git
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
 * The extension of each common image type — a closed list, so the name on disk is never the request's to choose (review
 * SEC-001, CARTO-730: `image/html` would have been written `.html`). No SVG: it may carry a script.
 */
const IMAGE_EXTENSIONS: ReadonlyMap<string, string> = new Map([
  ['png', 'png'],
  ['jpeg', 'jpg'],
  ['webp', 'webp'],
  ['gif', 'gif'],
  ['avif', 'avif'],
  ['bmp', 'bmp'],
  ['tiff', 'tif'],
])

/** The extension of any other image type: kept all the same — a plate is never refused for its format — under a name no program runs. */
const OTHER_IMAGE_EXTENSION = 'bin'

/**
 * The file extension of an image's type — `image/png` → `png`, `image/jpeg` → `jpg`, a type off the list → `bin`.
 * @param mime - the type, already checked by {@link isImageMime}
 * @returns the extension, without its dot
 */
export function imageExtension(mime: string): string {
  const subtype = mime.slice(mime.indexOf('/') + 1).toLowerCase()
  // A map, not an object: `image/constructor` must not find an inherited key (review QUAL-001).
  return IMAGE_EXTENSIONS.get(subtype) ?? OTHER_IMAGE_EXTENSION
}

/**
 * Where an image's file is, under the years folder: the image itself, by its type's extension (CARTO-730 — it was a JSON
 * of base64 until then).
 * @param map - the map's name
 * @param id - the image's id
 * @param mime - the image's type, already checked by {@link isImageMime}
 * @returns the path
 */
export function imageFilePath(map: string, id: string, mime: string): string {
  return `${map}/${IMAGES_FOLDER}/${id}.${imageExtension(mime)}`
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

/**
 * An envelope (EHA-699): an arc or a cone. **Older files also hold** a centre, an anchor, a stretch and the arc's two
 * distortions: read, then dropped by {@link imageOfStored} — the stretch is the image's own now.
 */
const storedWarp = z.discriminatedUnion('style', [
  z.strictObject({
    style: z.literal('arc'),
    axis: z.enum(['horizontal', 'vertical']),
    bend: percent,
    centre: percent.optional(),
    anchor: percent.optional(),
    stretch: percent.optional(),
    horizontal: percent.optional(),
    vertical: percent.optional(),
  }),
  z.strictObject({
    style: z.literal('cone'),
    curvature: percent,
    centre: percent.optional(),
    anchor: percent.optional(),
    stretch: percent.optional(),
  }),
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
  stretch: percent.optional(),
  stretchStart: finite.refine((n) => n >= 0 && n <= 100).optional(),
  opacity: finite.refine((n) => n >= 0 && n <= 100),
  hidden: z.literal(true).optional(),
  mergedFrom: z.string().regex(IMAGE_ID).optional(),
  locked: z.literal(true).optional(),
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
    sayDropped(result.data.images)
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
      ...(image.stretch === undefined ? {} : { stretch: image.stretch }),
      ...(image.stretchStart === undefined ? {} : { stretchStart: image.stretchStart }),
      opacity: image.opacity,
      ...(image.hidden === true ? { hidden: true as const } : {}),
      ...(image.mergedFrom === undefined ? {} : { mergedFrom: image.mergedFrom }),
      ...(image.locked === true ? { locked: true as const } : {}),
    })),
  }
}

/**
 * The reference image a stored one stands for.
 * @param stored - the manifest's entry
 * @returns the image
 */
export function imageOfStored(stored: StoredImage): ReferenceImage {
  const { warp } = stored
  return {
    id: stored.id,
    name: stored.name,
    natural: stored.natural,
    corners: stored.corners,
    ...(warp === undefined ? {} : { warp: pureWarp(warp) }),
    ...storedStretch(stored),
    opacity: stored.opacity,
    ...(stored.hidden === true ? { hidden: true as const } : {}),
    ...(stored.mergedFrom === undefined ? {} : { mergedFrom: stored.mergedFrom }),
    ...(stored.locked === true ? { locked: true as const } : {}),
  }
}

/**
 * The stretch of a stored image: its own, or — in an older file — the one its envelope held, starting at the bottom.
 * @param stored - the manifest's entry
 * @returns the two numbers, or nothing for no stretch
 */
function storedStretch(stored: StoredImage): { stretch?: number; stretchStart?: number } {
  const stretch = stored.stretch ?? stored.warp?.stretch
  const start = stored.stretchStart ?? 0
  return {
    ...(stretch === undefined || stretch === 0 ? {} : { stretch }),
    ...(start === 0 ? {} : { stretchStart: start }),
  }
}

/** The keys of an older envelope that bent the picture and that the envelope no longer holds. */
const DROPPED_KEYS: readonly string[] = ['centre', 'anchor', 'horizontal', 'vertical']

/**
 * Say, once a manifest is read, which images of an older file lose a setting of their envelope: the picture then opens
 * bent otherwise than it was left, and the next save writes it without that setting. A warning, the file being read
 * all the same (the dev, 2026-12-13).
 * @param images - the manifest's images
 */
function sayDropped(images: readonly StoredImage[]): void {
  for (const stored of images) {
    const { warp } = stored
    if (warp === undefined) continue
    const lost = Object.entries(warp)
      .filter(([key, value]) => DROPPED_KEYS.includes(key) && value !== 0)
      .map(([key]) => key)
    if (lost.length > 0) {
      console.warn(
        `[Cartographer] the image "${stored.name}" keeps its envelope without ${lost.join(', ')}, settings of an older file; it may open bent otherwise.`
      )
    }
  }
}

/**
 * An envelope with only what it holds now: the keys of older files are left behind, said by {@link sayDropped}.
 * @param warp - what the file holds
 * @returns the envelope
 */
function pureWarp(warp: NonNullable<StoredImage['warp']>): ImageWarp {
  return warp.style === 'arc'
    ? { style: 'arc', axis: warp.axis, bend: warp.bend }
    : { style: 'cone', curvature: warp.curvature }
}
