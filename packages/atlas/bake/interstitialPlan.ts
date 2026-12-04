/**
 * What the loading screen's pictures are made into (ATLAS-523): from the pool — `packages/atlas/interstitial/`, an
 * original per picture and `pool.json`, which names each, its focus and its credit — the files to write, each picture in
 * each width no wider than its original and in each format, and the manifest that lists them. Pure: the files are written
 * by `interstitialImages.ts`.
 */

import {
  INTERSTITIAL_FILE_NAME,
  INTERSTITIAL_FORMATS,
  INTERSTITIAL_NAME,
  INTERSTITIAL_WIDTHS,
  readInterstitialManifest,
} from '@europe-historical-atlas/core/data/interstitial'

import type {
  InterstitialFile,
  InterstitialFormat,
  InterstitialImage,
  InterstitialKind,
  InterstitialManifest,
} from '@europe-historical-atlas/core/data/interstitial'

/** One picture of the pool, as `pool.json` names it. */
export interface PoolImage {
  /** Its name, unique in the pool — the made files are named after it. */
  readonly id: string
  /** What it is: a view of the map, or a portrait. */
  readonly kind: InterstitialKind
  /** Its original, in the pool's folder. */
  readonly file: string
  /** The point that stays in view, `[x, y]` as shares of its width and height. */
  readonly focus: readonly [number, number]
  /** Its credit, for an artist's work. */
  readonly credit?: string
}

/** One file to write: from which original, in which format and width, under which name. */
export interface PlannedFile {
  /** The original, in the pool's folder. */
  readonly source: string
  /** The format. */
  readonly format: InterstitialFormat
  /** The width, in pixels. */
  readonly width: number
  /** The file's name, in the made folder. */
  readonly file: string
}

/** The plan: the files to write and the manifest that lists them. */
export interface InterstitialPlan {
  /** The files to write. */
  readonly files: readonly PlannedFile[]
  /** The manifest. */
  readonly manifest: InterstitialManifest
}

/**
 * The widths a picture is made in: each of {@link INTERSTITIAL_WIDTHS} no wider than its original, and the original's
 * own when it is narrower than the widest — a picture is never enlarged.
 * @param originalWidth - the original's width, in pixels
 * @returns the widths, narrowest first
 */
export function widthsFor(originalWidth: number): number[] {
  const widths: number[] = INTERSTITIAL_WIDTHS.filter((width) => width <= originalWidth)
  const widest = INTERSTITIAL_WIDTHS.at(-1) ?? 0
  if (originalWidth < widest && !widths.includes(originalWidth)) widths.push(originalWidth)
  return widths
}

/**
 * Plan the pool's files and their manifest.
 * @param pool - the pool's pictures
 * @param widthOf - the width of an original, read by the caller
 * @returns the plan; its manifest checked as the screen will read it
 * @throws {Error} on two pictures of one name, or a name that is not small letters, digits and hyphens
 */
export function planInterstitial(
  pool: readonly PoolImage[],
  widthOf: (file: string) => number
): InterstitialPlan {
  const files: PlannedFile[] = []
  const images: InterstitialImage[] = []
  const seen = new Set<string>()
  for (const picture of pool) {
    if (seen.has(picture.id))
      throw new Error(`[Atlas] two pictures of the pool are named « ${picture.id} »`)
    if (!INTERSTITIAL_NAME.test(picture.id) || !INTERSTITIAL_FILE_NAME.test(picture.file))
      throw new Error(
        `[Atlas] the pool's picture « ${picture.id} » (${picture.file}) is not named in small letters, digits and hyphens`
      )
    seen.add(picture.id)
    const byFormat = {} as Record<InterstitialFormat, InterstitialFile[]>
    for (const format of INTERSTITIAL_FORMATS) {
      byFormat[format] = widthsFor(widthOf(picture.file)).map((width) => {
        const file = `${picture.id}-${String(width)}.${format}`
        files.push({ source: picture.file, format, width, file })
        return { width, file }
      })
    }
    images.push({
      id: picture.id,
      kind: picture.kind,
      focus: picture.focus,
      ...(picture.credit === undefined ? {} : { credit: picture.credit }),
      files: byFormat,
    })
  }
  return { files, manifest: readInterstitialManifest({ version: 1, images }) }
}
