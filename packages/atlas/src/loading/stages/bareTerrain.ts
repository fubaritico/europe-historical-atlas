/**
 * **The bare terrain at the startup: the build's picture when it is the one the page would bake** (`bake/terrainImage.ts`),
 * else the worker's bake, as every visit did before — 4.2 s under Node for the relief at supersample 2, measured
 * 2026-12-15, against a picture of about 0.7 MB decoded off the page's thread.
 *
 * **The build's picture is the page's own bake only** under the defaults of the texture and with the land mask: a panel
 * that moved a setting, or a mask that failed (the coast then laid on the elevation), bakes in the worker.
 *
 * **A picture that does not come is baked here, said in the console** — the same pixels from the same composer, only
 * slower (decided 2026-12-15 by the coder, the dev remote: no screen for a picture the page can make itself).
 */

import { DEFAULT_TERRAIN_OPTIONS } from '@europe-historical-atlas/core/pipeline/terrainCompose'

import { wrapBareTerrainImage } from '../../scene/relief/terrainTexture'

import { rebuildTexture } from './texture'

import type { PipelineContext } from '../pipelineContext'
import type { ProgressReport } from '@europe-historical-atlas/core/pipeline/mapCompute'
import type { TerrainTextureOptions } from '@europe-historical-atlas/core/pipeline/terrainCompose'

/** The settings that only tint a bake by a year's grid: without a grid they change no pixel. */
const TINT_ONLY: ReadonlySet<keyof TerrainTextureOptions> = new Set([
  'politicalMode',
  'politicalStrength',
])

/**
 * Whether the texture's settings are the defaults the build baked its picture under, the tint's aside.
 * @param options - the page's texture settings
 * @returns `true` when every setting that changes a pixel of the bare terrain is the default
 */
export function bakesAsBuilt(options: TerrainTextureOptions): boolean {
  return (Object.keys(DEFAULT_TERRAIN_OPTIONS) as (keyof TerrainTextureOptions)[]).every(
    (key) => TINT_ONLY.has(key) || options[key] === DEFAULT_TERRAIN_OPTIONS[key]
  )
}

/**
 * Let the build's picture go, whenever it lands — on a path that will not lay it.
 * @param picture - the picture being read
 */
export function releasePicture(picture: Promise<ImageBitmap | null>): void {
  picture.then(
    (image) => image?.close(),
    () => undefined
  )
}

/**
 * Whether the build's picture is what this page would bake now: the texture's defaults, over the land mask.
 * @param context - the pipeline's world
 * @returns `true` when the picture may stand for the bake
 */
function asBuiltNow(context: PipelineContext): boolean {
  return context.sources.landMask !== null && bakesAsBuilt(context.dev.texture)
}

/**
 * Lay the bare terrain on the relief, at the startup — no year's grid is held yet, so no bake is tinted: the build's
 * picture when it is the page's own bake, else the worker's.
 *
 * **The ticket is taken before the wait**, as every bake takes it at its start: a bake asked while the picture is read
 * (a panel's setting moved) is newer and wins, and the picture is let go. The settings are read again after the wait.
 * @param context - the pipeline's world
 * @param picture - the build's picture, started beside the relief; `null` when the site has none
 * @param onProgress - where the worker's bake is announced, when it bakes
 * @returns once the terrain is on the relief, or once a newer bake has superseded this one
 */
export async function layBareTerrain(
  context: PipelineContext,
  picture: Promise<ImageBitmap | null>,
  onProgress?: ProgressReport
): Promise<void> {
  if (!asBuiltNow(context)) {
    releasePicture(picture)
    return rebuildTexture(context, onProgress)
  }
  const isCurrent = context.bakeGate.begin()
  // The worker's bake instead, unless a newer bake already stands for this one.
  const bakeInstead = (): Promise<void> =>
    !context.isDisposed() && isCurrent() ? rebuildTexture(context, onProgress) : Promise.resolve()
  let image: ImageBitmap | null
  try {
    image = await picture
  } catch (error: unknown) {
    console.warn(
      '[atlas] the bare terrain baked by the build did not come — baked here instead',
      error
    )
    return bakeInstead()
  }
  if (image === null) return bakeInstead()
  if (context.isDisposed() || !isCurrent() || !asBuiltNow(context)) {
    image.close()
    return bakeInstead()
  }
  context.layers.setTexture(wrapBareTerrainImage(image))
  context.held.bareTexture = true
}
