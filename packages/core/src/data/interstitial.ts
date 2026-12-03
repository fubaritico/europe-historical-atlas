/**
 * The pictures of the atlas's loading screen (ATLAS-523, the dev, 2026-12-03: « piocher dans une liste d'images dans un
 * répertoire, assembler et afficher »): views of the map and portraits, each made ahead of the visit in a few widths
 * and two formats (`packages/atlas/bake/interstitialImages.ts`), listed in one manifest the screen reads, three or four
 * of them drawn at each visit and shown one after the other.
 */

import { z } from 'zod/mini'

/** The formats each picture is made in, the lightest first — the browser takes the first it reads. */
export const INTERSTITIAL_FORMATS = ['avif', 'webp'] as const

/** One of {@link INTERSTITIAL_FORMATS}. */
export type InterstitialFormat = (typeof INTERSTITIAL_FORMATS)[number]

/**
 * The page's element that holds the loading screen's pictures: written into `index.html` at the build, drawn in it by the
 * page's own script, read by the atlas (`packages/atlas/bake/loadingShell.tsx`, `src/loading/loadingPictures.ts`).
 */
export const LOADING_PICTURES_ID = 'atlas-loading-pictures'

/** The loading screen drawn into the page at the build, which the atlas's interface takes over (`ui/mountInterface`). */
export const LOADING_SHELL_ID = 'atlas-loading-shell'

/** The widths each picture is made in, never wider than its original. */
export const INTERSTITIAL_WIDTHS = [800, 1600, 2560] as const

/** One made file of a picture: its width and its path, under the manifest's folder. */
export interface InterstitialFile {
  /** Its width, in pixels. */
  readonly width: number
  /** Its file, relative to the manifest. */
  readonly file: string
}

/** One picture of the loading screen. */
export interface InterstitialImage {
  /** Its name, unique in the manifest. */
  readonly id: string
  /**
   * The point that stays in view however the picture is cropped — a face, the heart of a map: `[x, y]`, each a share of
   * its width and height in `[0, 1]`.
   */
  readonly focus: readonly [number, number]
  /** Its credit when it is an artist's work — « Albrecht Dürer, Charlemagne, 1512 »; none for a view of our own map. */
  readonly credit?: string
  /** Its files, by format, narrowest first. */
  readonly files: Readonly<Record<InterstitialFormat, readonly InterstitialFile[]>>
}

/** The manifest: every picture the screen may draw from. */
export interface InterstitialManifest {
  /** The format's version. */
  readonly version: 1
  /** The pictures. */
  readonly images: readonly InterstitialImage[]
}

/**
 * What a picture's name and a file's name may be: small letters, digits and hyphens, a file's with its extension — they
 * become paths on disk and words of a `srcset`, where a `/`, a space or a comma would mean something else (review
 * SEC-002).
 */
export const INTERSTITIAL_NAME = /^[a-z0-9][a-z0-9-]*$/
/** {@link INTERSTITIAL_NAME}, for a file: the name, a dot, its extension. */
export const INTERSTITIAL_FILE_NAME = /^[a-z0-9][a-z0-9-]*\.[a-z0-9]+$/

const share = z.number().check(z.gte(0), z.lte(1))
const fileSchema = z.strictObject({
  width: z.int().check(z.positive()),
  file: z.string().check(z.regex(INTERSTITIAL_FILE_NAME)),
})
const filesSchema = z.array(fileSchema).check(z.minLength(1))

/** The manifest as it is written: what the screen refuses to read otherwise. */
export const interstitialManifestSchema = z.strictObject({
  version: z.literal(1),
  images: z.array(
    z.strictObject({
      id: z.string().check(z.regex(INTERSTITIAL_NAME)),
      focus: z.tuple([share, share]),
      credit: z.optional(z.string().check(z.minLength(1))),
      files: z.strictObject({ avif: filesSchema, webp: filesSchema }),
    })
  ),
})

/**
 * Read a manifest.
 * @param json - the manifest as parsed from its file
 * @returns the manifest
 * @throws {z.core.$ZodError} when it is not one
 */
export function readInterstitialManifest(json: unknown): InterstitialManifest {
  return interstitialManifestSchema.parse(json) as InterstitialManifest
}

/**
 * Draw the pictures of one visit: `count` of them, each once, in a random order. **Self-contained** — it reads nothing
 * outside its body — because the page runs it as it is, written into `index.html` at the build
 * (`packages/atlas/bake/loadingShell.tsx`), before the atlas's script arrives.
 * @param pictures - what to draw from: the manifest's pictures, or the pictures made from them
 * @param count - how many; fewer when there are fewer
 * @param random - a number in `[0, 1)` at each call — `Math.random`, or a test's
 * @returns the pictures drawn
 */
export function drawInterstitial<T>(
  pictures: readonly T[],
  count: number,
  random: () => number
): T[] {
  const pool = [...pictures]
  // A partial Fisher–Yates: each of the first `count` places takes one of what is left.
  const drawn: T[] = []
  while (drawn.length < count && pool.length > 0) {
    const at = Math.floor(random() * pool.length)
    const [picked] = pool.splice(at, 1)
    if (picked !== undefined) drawn.push(picked)
  }
  return drawn
}

/**
 * A picture as the loading screen shows it: its two formats as `srcset`s, the lightest first, its narrowest WebP as the
 * `src` of a browser that reads no `srcset`, its focus as an `object-position` — made at the build from the manifest
 * (`interstitialPictureOf`), drawn in the page (`drawInterstitial`), read by the atlas (`readInterstitialPictures`).
 */
export interface InterstitialPicture {
  /** Its name. */
  readonly id: string
  /** Its files in AVIF, as a `srcset`: « …-800.avif 800w, …-1600.avif 1600w ». */
  readonly avif: string
  /** Its files in WebP, as a `srcset`, for a browser that reads no AVIF. */
  readonly webp: string
  /** Its narrowest WebP file, the `src` of a browser that reads no `srcset`. */
  readonly src: string
  /** The point that stays in view, as a CSS `object-position`: « 35% 55% ». */
  readonly position: string
  /** Its credit, for an artist's work. */
  readonly credit?: string
}

/**
 * Write one format's files as a `srcset`.
 * @param folder - the pictures' folder, ending in `/`
 * @param files - the files, narrowest first
 * @returns « …-800.avif 800w, …-1600.avif 1600w »
 */
function srcsetOf(folder: string, files: readonly InterstitialFile[]): string {
  return files.map((file) => `${folder}${file.file} ${String(file.width)}w`).join(', ')
}

/**
 * Write a share in `[0, 1]` as a CSS percentage, to a tenth.
 * @param share - the share
 * @returns « 35% »
 */
function percentOf(share: number): string {
  return `${String(Math.round(share * 1000) / 10)}%`
}

/**
 * A picture of the manifest as the loading screen shows it.
 * @param image - the manifest's picture
 * @param folder - the pictures' folder, ending in `/`
 * @returns the picture, ready to be shown
 * @throws {Error} when it has no WebP file — a picture the manifest's reader would have refused
 */
export function interstitialPictureOf(
  image: InterstitialImage,
  folder: string
): InterstitialPicture {
  const [x, y] = image.focus
  // The manifest's reader refuses a format with no file: a picture without one was never read, it was built by hand.
  const narrowest = image.files.webp[0]?.file
  if (narrowest === undefined) throw new Error(`the picture « ${image.id} » has no WebP file`)
  return {
    id: image.id,
    avif: srcsetOf(folder, image.files.avif),
    webp: srcsetOf(folder, image.files.webp),
    src: `${folder}${narrowest}`,
    position: `${percentOf(x)} ${percentOf(y)}`,
    ...(image.credit === undefined ? {} : { credit: image.credit }),
  }
}

const filled = z.string().check(z.minLength(1))

/** The pictures as the page hands them to the atlas: what it refuses to read otherwise. */
export const interstitialPicturesSchema = z.array(
  z.strictObject({
    id: filled,
    avif: filled,
    webp: filled,
    src: filled,
    position: filled,
    credit: z.optional(filled),
  })
)

/**
 * Read the pictures the page drew.
 * @param json - the pictures as parsed from the page
 * @returns the pictures, in the order they are shown
 * @throws {z.core.$ZodError} when they are not pictures
 */
export function readInterstitialPictures(json: unknown): InterstitialPicture[] {
  return interstitialPicturesSchema.parse(json) as InterstitialPicture[]
}
