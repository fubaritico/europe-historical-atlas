/**
 * **The land mask's coast at the startup, never traced on the page's thread** (ATLAS-430): the build's file when the site
 * has it (~0.25 MB, read in ~10 ms), else the worker's trace (~2 s, the dev server) — the same coast, in the same format
 * (`core/data/coastFile`). Held in `sources.maskCoast` for every redraw of the coast (`waters/mapCoastLayer`).
 *
 * **Without the mask there is nothing to bring**: the coast then follows the elevation at the sea level, and the page
 * traces it as before. **A file that does not come is traced by the worker, a worker that fails leaves it to the page** —
 * the same coast each time, only slower; each said in the console (the coder's call, the dev remote, 2026-12-15, as for
 * the bare terrain: `known-issues/atlas.md`).
 */

import { decodeCoast } from '@europe-historical-atlas/core/data/coastFile'

import type { PipelineContext } from '../pipelineContext'
import type { CoastlineSegment } from '@europe-historical-atlas/core/data/coastlineSource'

/**
 * Bring the mask's coast into the sources: the build's, else the worker's.
 * @param context - the pipeline's world, its sources and its compute installed
 * @param file - the build's coast, started beside the relief; `null` when the site has none
 * @returns once the coast is held, or left to the page
 */
export async function bringTheCoast(
  context: PipelineContext,
  file: Promise<CoastlineSegment[] | null>
): Promise<void> {
  if (!context.sources.landMask) return
  let coast: CoastlineSegment[] | null = null
  try {
    coast = await file
  } catch (error: unknown) {
    console.warn(
      '[atlas] the coast traced by the build did not come — traced in the worker instead',
      error
    )
  }
  if (coast === null && !context.isDisposed()) {
    try {
      coast = decodeCoast(await context.box.compute.traceCoast())
    } catch (error: unknown) {
      console.warn(
        '[atlas] the worker could not trace the coast — traced on the page instead',
        error
      )
    }
  }
  if (context.isDisposed()) return
  context.sources.maskCoast = coast
}
