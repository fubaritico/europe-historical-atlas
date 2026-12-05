/**
 * A change of year: its polities fetched, computed into tints and lines, baked into the texture, laid on the relief.
 */

import { authoredRegionColours } from '@europe-historical-atlas/core/data/polityColours'
import { FILL_TILE_CELLS } from '@europe-historical-atlas/core/pipeline/fillTileRanges'
import { scaleProgress } from '@europe-historical-atlas/core/pipeline/inlineCompute'
import { vassalBandCut } from '@europe-historical-atlas/core/pipeline/vassalBands'
import { hexToRgb } from '@europe-historical-atlas/core/utils/color'

import { paintsExactFills, yearPaintsExactFills } from '../../scene/political/paintsExactFills'
import { tribeCutSettings } from '../../scene/political/tribes/mapTribeLayer'
import { meshVertexGrid, meshWorldDepth } from '../../scene/relief/reliefMesh'
import { WORLD_WIDTH } from '../../scene/world'
import { politicalPalette } from '../../tunables/params'
import { bandsOnGrid } from '../bakedBandsSource'
import { COMPUTE_PHASE_MESSAGES } from '../computeLabels'
import { AheadReadFailure } from '../workerCut'
import { workerSteps } from '../workerSteps'
import { installSettledYear, settleYearBorders } from '../yearBorders'
import { startStep, timedStep } from '../yearTiming'

import { bakedOverlapsFor, sayStaleOverlaps } from './bakedOverlaps'
import { rebuildYearNames } from './names'
import { rebuildTexture } from './texture'

import type { MeasuredTribes } from '../../scene/political/tribes/mapTribeLayer'
import type { DevState } from '../../tunables/devState'
import type { PipelineContext } from '../pipelineContext'
import type { AheadYear, WorkerCut } from '../workerCut'
import type { RegionSet } from '@europe-historical-atlas/core/data/regionSource'
import type { GeoBounds } from '@europe-historical-atlas/core/geo/mercator'
import type { BakedBands } from '@europe-historical-atlas/core/pipeline/bakedBands'
import type { FillArrays } from '@europe-historical-atlas/core/pipeline/fillBuffers'
import type { FillGrid } from '@europe-historical-atlas/core/pipeline/fillTriangles'
import type {
  MapCompute,
  PoliticalResult,
  ProgressReport,
} from '@europe-historical-atlas/core/pipeline/mapCompute'
import type { SettledYear } from '@europe-historical-atlas/core/pipeline/settleYear'
import type { VassalBandCut } from '@europe-historical-atlas/core/pipeline/vassalBands'

/**
 * How drawing a year divides the share of the bar it is given. Measured rather than chosen: the fetch is a local file,
 * the compute costs hundreds of milliseconds and the bake longer still. What is left above `bake` is the fills and the
 * borders, built on this thread.
 */
const POLITICAL_SPLIT = { fetch: 0.1, compute: 0.65, bake: 0.95 }

/**
 * The same for a year the fills paint — no grid, no bake: read, cut in the worker, laid here. Measured in Chrome on the
 * built site, 2026-11-08, on 1100 at the startup: read 0.3–0.4 s, cut 0.7 s, settled and laid 0.15 s.
 */
const EXACT_SPLIT = { fetch: 0.29, cut: 0.87 }

/**
 * The year chosen in the panel, snapped to its century.
 * @param context - the pipeline's world
 * @returns the year
 */
export function centuryOf(context: PipelineContext): number {
  return Math.round(context.dev.political.year / 100) * 100
}

/**
 * Draw a year: its polities fetched, computed into tints and lines, baked into the texture, the fills and the borders
 * laid on the relief — reporting from nought to one of the share of the bar it is given.
 *
 * Every await below is a place a second rebuild can start — the palette pickers fire continuously, and a year fetched
 * from cache can overtake one still in flight. Checked before *every* side effect, not only before the state write: a
 * stale call whose raster was correctly suppressed would otherwise still go on to overwrite the live texture and the
 * border layer underneath the newer one.
 * @param context - the pipeline's world
 * @param isCurrent - whether this year is still the newest asked for
 * @param report - where its progress goes, `0..1` of its share, with the step running
 * @returns the year drawn; `null` when torn down or overtaken
 * @throws what the fetch or the compute throws — the caller tells it as the year's failure
 */
async function drawYear(
  context: PipelineContext,
  isCurrent: () => boolean,
  report: ProgressReport
): Promise<DrawnYear | null> {
  const asked = centuryOf(context)
  const { clock } = context
  // 0. A year set aside under the settings of now comes back whole, in a frame (ATLAS-333).
  const endRestore = startStep(clock, asked, 'restore')
  const restored = restoreYear(context, asked)
  if (restored !== null) {
    endRestore()
    return { loaded: restored, restored: true }
  }
  // 1. The year's polities: from its compute in flight when the map was being prepared — joined where it stands, never
  //    a second load beside it on the one worker (ATLAS-396) — fetched otherwise. Drop out if torn down or overtaken.
  const ahead = context.computed.take(asked, context.layers.yearStamp())
  const { loaded, cut } =
    ahead === null
      ? {
          loaded: await timedStep(clock, asked, 'fetch', () => context.assets.regions.load(asked)),
          cut: null,
        }
      : await timedStep(clock, asked, 'join', () => {
          // The bar takes up the compute where it stands, then follows it (EHA-595).
          ahead.follow(report)
          return joinAhead(ahead.result)
        })
  if (context.isDisposed() || !isCurrent()) return null
  // 2. The year's tints and traced lines: from the compute's grid, or — for a year the fills paint — straight from it,
  //    its polities then settled and cut in the worker, each step said on the bar as it starts (`prepareYear`).
  const exact = yearPaintsExactFills(context.dev, loaded)
  // A year the fills paint traces nothing: its lines and tints are settled from its anchors, in the worker.
  const result = exact
    ? await releaseGrid(context)
    : await gridYearResult(
        context,
        loaded,
        scaleProgress(report, POLITICAL_SPLIT.fetch, POLITICAL_SPLIT.compute)
      )
  if (context.isDisposed() || !isCurrent()) return null
  return installYear(context, { asked, loaded, result, cut }, isCurrent, report)
}

/**
 * A compute in flight, awaited for the reader who asked for its map: its read failure told as the year's own — the
 * error the read threw, as an ordinary load would tell it.
 * @param ahead - the compute
 * @returns the year and the worker's cut
 * @throws what the read threw, or what the compute threw
 */
async function joinAhead(ahead: Promise<AheadYear>): Promise<AheadYear> {
  try {
    return await ahead
  } catch (error: unknown) {
    throw error instanceof AheadReadFailure ? error.cause : error
  }
}

/**
 * Put a year read and computed on screen: the one shown set aside, the year's lines settled, the terrain baked when it
 * must be, the fills, borders and events laid.
 * @param context - the pipeline's world
 * @param year - the year asked, its polities and what the compute settled
 * @param year.asked - the year asked for
 * @param year.loaded - its polities
 * @param year.result - its tints and traced lines from the grid; `null` for a year the fills paint, settled in the
 *   worker
 * @param year.cut - what the worker prepared when the year was computed ahead; `null` to prepare it now
 * @param isCurrent - whether this year is still the newest asked for
 * @param report - where its progress goes
 * @returns the year drawn; `null` when torn down or overtaken during the bake
 */
async function installYear(
  context: PipelineContext,
  year: { asked: number; loaded: RegionSet; result: PoliticalResult | null; cut: WorkerCut | null },
  isCurrent: () => boolean,
  report: ProgressReport
): Promise<DrawnYear | null> {
  const { dev, sources, layers } = context
  const { asked, loaded, result } = year
  // 3. The bake, the cuts and the settling, all off this thread, side by side — the last wait: none reads the year on
  //    screen, so nothing of it is touched before them. Done already when the year was computed ahead (ATLAS-396).
  const cut =
    year.cut ??
    (await timedStep(context.clock, asked, 'prepare', () => prepareYear(context, loaded, report)))
  if (context.isDisposed() || !isCurrent()) return null
  // 4. Lay the year — this thread's own work, held in one block: its step is said and painted first (ATLAS-333).
  report(yearPaintsExactFills(dev, loaded) ? EXACT_SPLIT.cut : POLITICAL_SPLIT.bake, 'borders')
  await context.afterPaint()
  if (context.isDisposed() || !isCurrent()) return null
  // How the year is settled, decided before anything moves: a defect here leaves the map as it was (review QUAL-002).
  const settle = settlerOf(context, loaded, cut, result)
  // From here to the end, no wait: the year on screen is set aside and the new one laid in one go, so a year overtaken
  // or failing leaves the map — and the years set aside — as they were (reviews QUAL-001, ARCH-001).
  if (asked !== sources.askedYear) setShownYearAside(context)
  // The year and its lines change together: a redraw between the two would read one year's pairs against the
  // other's polities, or one kind of year's patterns against the other kind's lines.
  sources.regionSet = loaded
  settle()
  // The worker's work, once the sources hold the year it was done for: laying the fills and the tribes does nothing here.
  if (cut !== null) primeWorkerCut(context, loaded, cut)
  // The fills and the border lines.
  const endFills = startStep(context.clock, asked, 'fills')
  layers.rebuildFills()
  endFills()
  const endBorders = startStep(context.clock, asked, 'borders')
  layers.rebuildBorders()
  endBorders()
  // 5. The events of this year only, once its map is on screen: a change of year that fails leaves the map, and its
  //    events, as they were (review QUAL-004). A no-op at startup, which pins them itself once the map is drawn.
  sources.askedYear = asked
  const endEvents = startStep(context.clock, asked, 'events')
  layers.rebuildEvents()
  endEvents()
  return { loaded, restored: false }
}

/**
 * How a year is settled into the sources: as the worker settled it, or here — a payload year from the lines its grid
 * traced, or an authored one drawn through the grid (the dev panel's *exact fills* off).
 * @param context - the pipeline's world
 * @param loaded - the year
 * @param cut - what the worker prepared, the year settled with it; `null` when it prepared nothing
 * @param result - what its grid traced; `null` for a year the fills paint
 * @returns the settling, to run once the year is laid
 * @throws when there is neither — a year the fills paint is settled in the worker whenever a relief is in, and none
 *   is drawn without one: a defect, said before anything of the map has moved
 */
function settlerOf(
  context: PipelineContext,
  loaded: RegionSet,
  cut: WorkerCut | null,
  result: PoliticalResult | null
): () => void {
  if (cut !== null)
    return () => {
      installSettledYear(context.sources, cut.settled)
    }
  if (result === null)
    throw new Error(`[atlas] ${String(loaded.year)} was neither traced nor settled in the worker`)
  return () => {
    const endSettle = startStep(context.clock, loaded.year, 'settle')
    settleYearBorders(context.sources, loaded, result, politicalPalette(context.dev.political))
    endSettle()
  }
}

/**
 * Hand the layers what the worker prepared for a year, once the sources hold it: its fills' arrays, keyed by the very
 * polities, grid and tints the sources now hold, and its tribes' patches.
 * @param context - the pipeline's world
 * @param loaded - the year
 * @param cut - what the worker prepared for it
 */
export function primeWorkerCut(context: PipelineContext, loaded: RegionSet, cut: WorkerCut): void {
  const { layers } = context
  const key = {
    regions: loaded.regions,
    grid: cut.grid,
    tintLevels: cut.settled.tintLevels,
    bandDepths: cut.settled.bandDepths,
    relief: cut.relief,
  }
  layers.primeFillArrays(key, cut.fillArrays)
  if (cut.tribes !== null) layers.primeTribeCut(cut.grid, cut.tribes)
}

/**
 * What a year needs before it can be laid in one go, both off this thread and side by side (ATLAS-333): the terrain
 * re-baked with its colours, in the share's bake slice — unless the fills paint the year and the bare terrain they lie
 * on is already on the relief, which that bake would give back pixel for pixel — and, for a year the fills paint, its
 * polities cut on the relief's grid in the worker, so laying them cuts nothing here.
 * @param context - the pipeline's world
 * @param loaded - the year's polities
 * @param report - where the bake's progress goes
 * @returns the worker's cut, or `null` when the texture carries the year or no relief is in yet — the fills then cut,
 *   or say what they wait for, as they always did
 * @throws what the bake or the cut throws — the caller tells it as the year's failure
 */
export async function prepareYear(
  context: PipelineContext,
  loaded: RegionSet,
  report: ProgressReport
): Promise<WorkerCut | null> {
  const { dev, sources } = context
  const exact = yearPaintsExactFills(dev, loaded)
  const heightmap = sources.heightmap
  const bake =
    exact && context.held.bareTexture
      ? Promise.resolve()
      : rebuildTexture(
          context,
          scaleProgress(report, POLITICAL_SPLIT.compute, POLITICAL_SPLIT.bake)
        )
  const authored = loaded.authored
  // The relief's heights, read now: the fills are laid on the relief on screen, a new one asks for new fills.
  const read = context.layers.reliefHeights()
  if (!exact || heightmap === null || authored === undefined || read === null) {
    await bake
    return null
  }
  const bounds = authored.bbox
  const grid = meshVertexGrid(heightmap.meta, dev.relief.segments)
  // Each of the worker's steps said on the bar as it starts (EHA-595).
  const steps = workerSteps(report, { from: EXACT_SPLIT.fetch, to: EXACT_SPLIT.cut })
  steps.overlaps()
  const settling = settleInWorker(context, loaded, authored)
  // The bands' distances measured ahead, fetched beside the settling: the build's on the built site, where a file that
  // does not arrive fails the year (ATLAS-407); on the dev server, those of a year baked ahead (ATLAS-598) — none, or
  // some measured on another grid than the panel's, and the worker measures.
  const bands = context.assets.bakedBands
    .load(loaded.year)
    .then((baked) => bandsOnGrid(baked, grid, loaded.year))
  const { heights } = read
  const relief = { grid, heights, worldDepth: meshWorldDepth(heightmap.meta, WORLD_WIDTH) }
  const [, fillArrays, settled, tribes] = await Promise.all([
    bake,
    // Each polity measured for its band beside its cut (ATLAS-398), off this thread like it — or its distances laid.
    Promise.all([settling, bands])
      .then(([year, baked]) => {
        steps.cut()
        const cut = vassalBandCut(loaded.regions, authored.year.registry.polities, bounds)
        return layYearFills(context, loaded, { year, cut, baked }, relief)
      })
      .then(steps.cutDone),
    settling,
    // The tribes the settling coloured, measured once it has.
    settling
      .then((year) => measureTribes(context, loaded, year.tribes, { bounds, grid }))
      .then(steps.tribesDone),
  ])
  return { grid, fillArrays, relief: read.relief, tribes, settled }
}

/**
 * Settle a year in the worker — its overlaps from the build when the site holds them for it (ATLAS-399), else computed
 * there. The palette is read now: a change of it starts a newer year, which this one gives way to.
 * @param context - the pipeline's world
 * @param loaded - the year's polities
 * @param authored - its files and its frame
 * @returns the year settled
 */
async function settleInWorker(
  context: PipelineContext,
  loaded: RegionSet,
  authored: NonNullable<RegionSet['authored']>
): Promise<SettledYear> {
  const palette = politicalPalette(context.dev.political)
  const baked = await bakedOverlapsFor(context, loaded.year)
  const settled = await timedStep(context.clock, loaded.year, 'settle', () =>
    context.box.compute.settleYear({
      year: authored.year,
      bbox: authored.bbox,
      regions: loaded.regions,
      palette,
      ...(baked === null ? {} : { baked }),
    })
  )
  sayStaleOverlaps(loaded.year, baked, settled)
  return settled
}

/**
 * A year's fills laid in the worker, in the tints its settling gave and each vassal measured for its band, so the page
 * only wraps their arrays (ATLAS-396, ATLAS-398).
 * @param context - the pipeline's world
 * @param loaded - the authored year
 * @param settled - the year as the worker settled it, and its regions as the band cuts them
 * @param settled.year - the settled year: its tints and its band depths
 * @param settled.cut - the regions flagged for the band, and the band's frame and reach
 * @param settled.baked - the distances the build measured, laid instead of measuring; `null` on the dev server
 * @param relief - the relief they are laid on
 * @param relief.grid - its subdivision
 * @param relief.heights - its height at every node
 * @param relief.worldDepth - the map plane's depth on Z
 * @returns the fills' arrays
 */
function layYearFills(
  context: PipelineContext,
  loaded: RegionSet,
  settled: { year: SettledYear; cut: VassalBandCut; baked: BakedBands | null },
  relief: { grid: FillGrid; heights: Float32Array; worldDepth: number }
): Promise<FillArrays> {
  const { year, cut, baked } = settled
  return timedStep(context.clock, loaded.year, 'cut', () =>
    context.box.compute.layFills({
      regions: cut.regions,
      tintLevels: year.tintLevels,
      bandDepths: year.bandDepths,
      band: cut.band,
      ...(baked === null ? {} : { bakedBands: baked }),
      worldWidth: WORLD_WIDTH,
      tileCells: FILL_TILE_CELLS,
      ...relief,
    })
  )
}

/**
 * A year's tribes measured in the worker, as `rebuildTribes` would measure them here (ATLAS-333).
 * @param context - the pipeline's world
 * @param loaded - the authored year
 * @param tribes - its tribes in their colours, as the settling gave them
 * @param ground - its frame and the relief's grid
 * @param ground.bounds - the frame
 * @param ground.grid - the relief's subdivision
 * @returns the patches and the settings read for them; `null` for a year with no tribe, which draws none
 */
async function measureTribes(
  context: PipelineContext,
  loaded: RegionSet,
  tribes: SettledYear['tribes'],
  ground: { bounds: GeoBounds; grid: FillGrid }
): Promise<MeasuredTribes | null> {
  const { dev } = context
  if (tribes.length === 0) return null
  // Read once, before the wait: the patches are kept under these, not under what the settings are when they land.
  const settings = tribeCutSettings(dev)
  const patches = await timedStep(context.clock, loaded.year, 'tribes', () =>
    context.box.compute.cutTribes(tribes, {
      claims: loaded.regions,
      bounds: ground.bounds,
      grid: ground.grid,
      ...settings,
    })
  )
  return { patches, settings }
}

/** A year on screen, and whether it came back from the years set aside rather than being built. */
interface DrawnYear {
  /** The year's polities. */
  readonly loaded: RegionSet
  /** Whether it was put back whole — its names with it, when they had come before it was left. */
  readonly restored: boolean
}

/**
 * Whether the year on screen can be set aside: a year whose countries are geometry (an authored year, exact fills on).
 * A year the texture carries is baked into it, so there is nothing to keep apart.
 * @param context - the pipeline's world
 * @returns the year on screen, or `null` when there is none to set aside
 */
export function shownYearToShelve(context: PipelineContext): number | null {
  const { sources, dev } = context
  if (sources.askedYear === null || sources.regionSet === null) return null
  return paintsExactFills(dev, sources) ? sources.askedYear : null
}

/**
 * Set the year on screen aside, when it can be. Its names still being placed would land on the next year: given up
 * here — the placement is kept in the names' cache all the same (`placeNames`), and laid when the year comes back.
 * @param context - the pipeline's world
 */
export function setShownYearAside(context: PipelineContext): void {
  const shown = shownYearToShelve(context)
  if (shown === null) return
  context.namesGate.begin()
  context.layers.shelveYear(shown)
}

/**
 * Put a year set aside back on screen, in place of the one shown — when it was set aside under the settings of now and
 * the year on screen can be set aside in turn. Otherwise nothing moves, and the year is built.
 * @param context - the pipeline's world
 * @param asked - the year asked for
 * @returns its polities when it came back; `null` when it must be built
 */
function restoreYear(context: PipelineContext, asked: number): RegionSet | null {
  const { sources, layers } = context
  if (asked === sources.askedYear || !layers.holdsYear(asked)) return null
  if (shownYearToShelve(context) === null) return null
  setShownYearAside(context)
  // The year asked is the one shown before its layers come back: its events came back with it, built for this very
  // year — or are pinned by the layers when it was left before they landed, and those read the year asked.
  sources.askedYear = asked
  if (!layers.restoreYear(asked) || sources.regionSet === null) {
    // `holdsYear` said yes a moment ago, with nothing between: a defect, said, never a blank map passed off as a year.
    throw new Error(
      `[atlas] ${String(asked)} was set aside under these settings, yet did not come back`
    )
  }
  return sources.regionSet
}

/**
 * A year through the compute's grid: rasterised, grown, coloured and traced — a per-century payload, or an authored
 * year with the panel's *exact fills* off. The grid it installs tints the next bake.
 * @param context - the pipeline's world
 * @param loaded - the year
 * @param report - where the compute's progress goes, when a bar is shown
 * @returns the tints and the traced lines
 */
async function gridYearResult(
  context: PipelineContext,
  loaded: RegionSet,
  report: ProgressReport | undefined
): Promise<PoliticalResult> {
  context.held.grid = true
  return context.box.compute.computePolitical(politicalRequest(context.dev, loaded), report)
}

/**
 * A year the fills paint, with no grid (ATLAS-333): nothing is traced — its lines, colours and tints are settled from
 * its anchors in the worker (`prepareYear`). Measured on 1100, 02/11: 1.6 s of rasterising saved per change of year.
 * The grid a previous year left in the compute is taken off, so no later bake tints the terrain with it.
 * @param context - the pipeline's world
 * @returns nothing traced — `null`, the year's result being its settling
 */
async function releaseGrid(context: PipelineContext): Promise<null> {
  if (context.held.grid) {
    // Written before the await, in the order the messages go to the compute: a newer year that sends its grid while
    // this clear is on its way sets the flag back after this line, as the compute will hold its grid after the clear.
    context.held.grid = false
    try {
      await context.box.compute.clearPolitical()
    } catch (error: unknown) {
      // Not cleared: the grid may still be there, so no later bake may believe the terrain bare. Told as the year's
      // failure by the caller.
      context.held.grid = true
      throw error
    }
  }
  return null
}

/**
 * A step's progress told on the bar, in the reader's language.
 * @param context - the pipeline's world
 * @returns the report
 */
export function barReport(context: PipelineContext): ProgressReport {
  return (fraction, phase) => {
    context.ui.progress.report(fraction, context.translate(COMPUTE_PHASE_MESSAGES[phase]))
  }
}

/**
 * A change of year, end to end, under its own bar; the names after it, outside the bar — the map stays on screen and
 * does not wait for them.
 * @param context - the pipeline's world
 * @returns once the year is on screen
 */
export async function rebuildPolitical(context: PipelineContext): Promise<void> {
  const { sources, ui } = context
  if (!sources.heightmap) return
  const isCurrent = context.politicalGate.begin()
  ui.progress.begin(context.translate('loadingYear', { year: String(centuryOf(context)) }))
  const asked = centuryOf(context)
  // Counted until it settles: a map prepared in the background waits for it (`prepareAside`).
  context.held.drawing += 1
  try {
    const drawn = await timedStep(context.clock, asked, 'total', () =>
      drawYear(context, isCurrent, barReport(context))
    )
    if (drawn === null) return
    ui.progress.report(1)
    // A year put back with its names needs none placed; one left before they came gets them now, from their cache.
    if (!drawn.restored || sources.yearNames === null) {
      void timedStep(context.clock, asked, 'names', () => rebuildYearNames(context, drawn.loaded))
    }
  } catch (error: unknown) {
    // A failed fetch or compute is told as a failure of the year's file.
    ui.reportAssetFailure('regions', error)
  } finally {
    // The bar closes whether the year landed, failed or was overtaken.
    ui.progress.end()
    context.held.drawing -= 1
  }
}

/**
 * The year drawn at startup, reporting into the share of the startup's bar it is given; the bar is the startup's to
 * open and close.
 * @param context - the pipeline's world
 * @param report - where its progress goes, `0..1` of its share
 * @returns the year drawn; `null` when torn down, overtaken, or failed — a failure is told as the year's
 */
export async function startYear(
  context: PipelineContext,
  report: ProgressReport
): Promise<RegionSet | null> {
  if (!context.sources.heightmap) return null
  const isCurrent = context.politicalGate.begin()
  try {
    // Nothing is set aside before the first year: the startup always builds it.
    return (await drawYear(context, isCurrent, report))?.loaded ?? null
  } catch (error: unknown) {
    // The first year failed: its events still stand, under its failure (the dev, 2026-10-26) — they are dated, and no
    // other year's map is on screen to contradict them.
    context.sources.askedYear = centuryOf(context)
    context.ui.reportAssetFailure('regions', error)
    return null
  }
}

/**
 * What the compute is asked for, gathered from the live tunables.
 *
 * **An authored year's claims are never grown toward the coast.** The growth exists for the per-century
 * payloads, whose schematic outlines miss the shore; an authored outline already runs along it, so the
 * growth only spreads each polity over the unclaimed land beside it — ~20 km past the line its author drew
 * and the atlas now draws exactly (seen 2026-10-13: Burgundy over the Alps, France over Lorraine).
 * @param dev - the live tunables
 * @param loaded - the year's polities
 * @returns the request
 */
export function politicalRequest(
  dev: DevState,
  loaded: RegionSet
): Parameters<MapCompute['computePolitical']>[0] {
  // One reading of the palette for both uses: the automatic tints and the editor's colours agree on it.
  const palette = politicalPalette(dev.political)
  return {
    regions: loaded.regions,
    rasterScale: dev.political.rasterScale,
    snapToCoast: loaded.authored === undefined ? dev.political.snapToCoast : 0,
    colorBySuzerain: dev.political.colorBySuzerain,
    palette: palette.map(hexToRgb),
    borderSmoothing: dev.political.borderSmoothing,
    // An authored year is painted in the Cartographer's colours, polity by polity: the editor shows what
    // the atlas publishes, or it is not an editor. `settleYearBorders` derives the same colours again after
    // the compute, for the tint levels and the tribes: a per-year cache across that await would cost more
    // than the second walk of the neighbour graph (ARCH-013).
    ...(loaded.authored === undefined
      ? {}
      : {
          colours: authoredRegionColours(loaded.authored.year, loaded.regions, palette),
        }),
  }
}
