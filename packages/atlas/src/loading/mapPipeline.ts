/**
 * What the map costs, and the order it is paid in.
 *
 * The compute runs off this thread when the browser allows it, because the texture bake is one
 * indivisible synchronous block — no amount of yielding between phases could keep the tab alive through
 * it. The inline implementation stays as the fallback, and needs the frame wait the worker has no use
 * for: on the main thread, a flag raised before a synchronous block is a flag nobody sees.
 *
 * It owns the sequence too. The relief, the mask and the political layer used to land independently,
 * each triggering its own bake, so the map arrived in three visible instalments each throwing away the
 * last. Deliberate stages replace them (`stages/startup`): the terrain, then the same map with its countries,
 * then the events. The steps live in `stages/`, the compute in `compute`; this file is their façade.
 */

import { createLatestOnly } from '@europe-historical-atlas/core/utils/latestOnly'

import { createFetchAssets } from './assets'
import { createCompute, createNameCompute } from './compute'
import { createComputedYears } from './computedYears'
import { withEarlyFiles } from './earlyFiles'
import { loadContent } from './mapContent'
import { createNameCache } from './nameCache'
import { rebuildYearNames } from './stages/names'
import { cancelPolitical, centuryOf, rebuildPolitical } from './stages/political'
import { prepareAside, startAhead } from './stages/prepareAside'
import { loadRivers } from './stages/rivers'
import { startup } from './stages/startup'
import { pushSources, rebuildTexture } from './stages/texture'

import type { MapPipelineDeps, PipelineContext } from './pipelineContext'
import type { PrepareOutcome } from './stages/prepareAside'
import type { MapCompute, ProgressReport } from '@europe-historical-atlas/core/pipeline/mapCompute'

/** The map's compute, sequenced. */
export interface MapPipeline {
  /**
   * Bring the map up: the terrain first, then the same map with its countries.
   * @param firstYear - the year to open, known once the address and the manifest are read (ATLAS-618): its files are
   *   started the moment it is, beside the relief. Absent, the year the tunables hold, known at once
   * @returns once the year is on screen
   */
  start: (firstYear?: Promise<number>) => Promise<void>
  /**
   * Re-bake the terrain texture and hang it on the relief.
   * @param onProgress - where to announce the bake, when a caller is showing a panel
   * @returns once the new texture is on screen, or once a newer bake has superseded this one
   */
  rebuildTexture: (onProgress?: ProgressReport) => Promise<void>
  /**
   * A change of year, end to end: fetch the territories, hand them to the compute, hang the result up.
   * @returns once the year is on screen
   */
  rebuildPolitical: () => Promise<void>
  /** Give up the change of year under way: the map on screen stays, the bar closes (ATLAS-641). */
  cancelPolitical: () => void
  /**
   * Place the year on screen's names again — how they are written or chosen changed in the panel.
   * @returns once they are on the map, or given up
   */
  rebuildNames: () => Promise<void>
  /**
   * Re-trace the border lines from the grid the compute already holds, then redraw them.
   *
   * The one border tunable that changes geometry rather than paint. It costs a trace, not a year.
   * @returns once the lines are back on screen
   */
  rebuildBorderGeometry: () => Promise<void>
  /**
   * Prepare a map in the background and set it aside, never shown (ATLAS-333, the maps kept ready around the one shown):
   * computed at once, laid only once the map is quiet (ATLAS-396).
   * @param year - the map
   * @param isCurrent - whether it is still wanted
   * @param whenQuiet - resolves when the map is quiet, the reader not acting on it
   * @returns how it ended
   */
  prepareAside: (
    year: number,
    isCurrent: () => boolean,
    whenQuiet: () => Promise<void>
  ) => Promise<PrepareOutcome>
  /**
   * Start a map's read and compute in the background, unless it is at hand — its laying left to `prepareAside`.
   * @param year - the map
   * @returns nothing
   */
  computeAhead: (year: number) => void
  /**
   * Free every map set aside but these, and every compute ahead but theirs.
   * @param years - the maps to keep
   * @returns nothing
   */
  keepYears: (years: readonly number[]) => void
  /** Stop the worker and release what it holds. */
  dispose: () => void
}

/**
 * Build the pipeline's two computes into its context — after the context exists, since a worker's failover writes
 * back into it.
 * @param context - the pipeline's world
 */
function installComputes(context: PipelineContext): void {
  // Should the map's worker die, the compute on this thread starts empty: hand it the sources again, then recompute
  // the year on screen — the pipeline's steps, passed in so the compute knows none of them.
  context.box.compute = createCompute(context, () =>
    pushSources(context).then(() => rebuildPolitical(context))
  )
  context.box.names = createNameCompute(context)
}

/**
 * Re-trace a payload year's border lines at the panel's smoothing, then redraw them — an authored year's lines go
 * through its anchors, so there is no raster trace to smooth.
 * @param context - the pipeline's world
 * @returns once the lines are redrawn, or the smoothing declined
 */
async function retraceBorders(context: PipelineContext): Promise<void> {
  if (!context.sources.regionSet) return
  // An authored year's lines go through its anchors (D3): there is no raster trace to smooth, and
  // re-tracing one here would replace the exact lines with the raster's.
  if (context.sources.regionSet.authored !== undefined) {
    console.warn(
      '[atlas] border smoothing does not apply to an authored year: its lines are exact.'
    )
    return
  }
  // Re-trace a payload year's lines at the new smoothing, then redraw them.
  try {
    const traced = await context.box.compute.deriveBorders(context.dev.political.borderSmoothing)
    if (context.isDisposed()) return
    context.sources.derivedBorders = traced
    context.layers.rebuildBorders()
  } catch (error: unknown) {
    console.error('border derivation failed', error)
  }
}

/**
 * The pipeline's world: the host's deps, with the default ports under any the host replaced, its gates, its caches and
 * its register of years computed ahead — the computes installed after, once it exists.
 * @param deps - the host's deps
 * @returns the context
 */
function createContext(deps: MapPipelineDeps): PipelineContext {
  // A map's files asked for together, not in three waves (the dev, 2026-12-14).
  const early = withEarlyFiles({ ...createFetchAssets(), ...deps.assets }, deps.locale)
  return {
    ...deps,
    assets: early.assets,
    startYearFiles: early.startYear,
    clearYearFiles: early.clear,
    // Two gates, because two independent results race: a dev-panel slider fires a bake per change, and a
    // change of year fires a whole political rebuild. Sharing one would have a bake cancel a year.
    bakeGate: createLatestOnly(),
    politicalGate: createLatestOnly(),
    namesGate: createLatestOnly(),
    box: { compute: null as unknown as MapCompute, names: null as unknown as MapCompute },
    nameFace: null,
    pendingRivers: { set: null },
    held: { grid: false, bareTexture: false, drawing: 0 },
    nameCache: createNameCache(),
    computed: createComputedYears(),
    // The browser's own clock and measures: a change of year's steps are read in its Performance panel.
    clock: deps.clock ?? performance,
  }
}

/**
 * Build the pipeline. Nothing is fetched until {@link MapPipeline.start} is called.
 * @param deps - the tunables, the sources, the layers, the interface and the worker factory
 * @returns the pipeline
 */
export function createMapPipeline(deps: MapPipelineDeps): MapPipeline {
  const context = createContext(deps)
  installComputes(context)

  return {
    async start(firstYear?: Promise<number>): Promise<void> {
      // The rivers and the events load on their own, beside the startup; the startup waits for the events before the
      // loading screen goes, the rivers never.
      loadRivers(context)
      const content = loadContent(context, context.assets.content)
      // The year's files started the moment the year is known, beside the relief — not once the relief is laid.
      const opening = (firstYear ?? Promise.resolve(centuryOf(context))).then((year) => {
        if (!context.isDisposed()) context.startYearFiles(year)
        return year
      })
      await startup(context, content, opening).catch((error: unknown) => {
        // Told as the relief, the loading screen kept under the message — true of a relief that failed; since the loading screen stays
        // until the whole map (ATLAS-333), an unexpected throw after the relief is told the same way, wrongly. The error
        // screen of ATLAS-394 replaces this (rules/error-handling.md, « a whole map or an error screen »).
        deps.ui.reportAssetFailure('heightmap', error)
      })
    },
    rebuildTexture(onProgress?: ProgressReport): Promise<void> {
      return rebuildTexture(context, onProgress)
    },
    rebuildPolitical(): Promise<void> {
      return rebuildPolitical(context)
    },
    cancelPolitical(): void {
      cancelPolitical(context)
    },
    rebuildNames(): Promise<void> {
      const year = deps.sources.regionSet
      return year === null ? Promise.resolve() : rebuildYearNames(context, year)
    },
    rebuildBorderGeometry(): Promise<void> {
      return retraceBorders(context)
    },
    prepareAside: (year, isCurrent, whenQuiet) =>
      prepareAside(context, year, { isCurrent, whenQuiet }),
    computeAhead(year: number): void {
      startAhead(context, year)
    },
    keepYears(years: readonly number[]): void {
      deps.layers.keepYears(years)
      context.computed.keepOnly(years)
    },
    dispose(): void {
      // Terminate before anything else: the worker is the only part of this that outlives the page's own
      // teardown if left alone, and a bake in flight has nothing left to hand its pixels to.
      context.box.compute.dispose()
      context.box.names.dispose()
      // The files read ahead and never taken hold their bytes until let go.
      context.clearYearFiles()
    },
  }
}
