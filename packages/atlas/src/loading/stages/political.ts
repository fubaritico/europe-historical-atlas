/**
 * A change of year: its territories fetched, computed into tints and lines, baked into the texture, laid on the relief.
 */

import { authoredRegionColours } from '@europe-historical-atlas/core/data/territoryColours'
import { overlapsKey } from '@europe-historical-atlas/core/pipeline/bakedOverlaps'
import { scaleProgress } from '@europe-historical-atlas/core/pipeline/inlineCompute'
import { readyYearStamp } from '@europe-historical-atlas/core/pipeline/readyYear'
import { hexToRgb } from '@europe-historical-atlas/core/utils/color'

import { WHOLE_MAP, tileKey, tilesIn } from '../../scene/political/imageTiles/tileFrame'
import { paintsExactFills, yearPaintsExactFills } from '../../scene/political/paintsExactFills'
import { tribeCutSettings } from '../../scene/political/tribes/mapTribeLayer'
import { meshVertexGrid } from '../../scene/relief/reliefMesh'
import { politicalPalette } from '../../tunables/params'
import { COMPUTE_PHASE_MESSAGES } from '../computeLabels'
import { currentReport } from '../currentReport'
import { missingTilesMessage } from '../imageTilesSource'
import { readyYearOfPage } from '../readyYearSource'
import { AheadReadFailure, discardCut } from '../workerCut'
import { workerSteps } from '../workerSteps'
import { installSettledYear, settleYearBorders } from '../yearBorders'
import { startStep, timedStep } from '../yearTiming'

import { bakedOverlapsFor, sayStaleOverlaps } from './bakedOverlaps'
import { rebuildYearNames } from './names'
import { rebuildTexture } from './texture'

import type { TileImage } from '../../scene/political/imageTiles/tileCache'
import type { MeasuredTribes } from '../../scene/political/tribes/mapTribeLayer'
import type { DevState } from '../../tunables/devState'
import type { PipelineContext } from '../pipelineContext'
import type { AheadYear, WorkerCut } from '../workerCut'
import type { RegionSet } from '@europe-historical-atlas/core/data/regionSource'
import type { GeoBounds } from '@europe-historical-atlas/core/geo/mercator'
import type { FillGrid } from '@europe-historical-atlas/core/pipeline/fillTriangles'
import type {
  MapCompute,
  PoliticalResult,
  ProgressReport,
} from '@europe-historical-atlas/core/pipeline/mapCompute'
import type { ReadyYear } from '@europe-historical-atlas/core/pipeline/readyYear'
import type { SettledYear } from '@europe-historical-atlas/core/pipeline/settleYear'
import type { TribePatch } from '@europe-historical-atlas/core/pipeline/tribePatches'

/**
 * How drawing a year divides the share of the bar it is given. Measured rather than chosen: the fetch is a local file,
 * the compute costs hundreds of milliseconds and the bake longer still. What is left above `bake` is the fills and the
 * borders, built on this thread.
 */
const POLITICAL_SPLIT = { fetch: 0.1, compute: 0.65, bake: 0.95 }

/**
 * The same for a year the fills paint — no grid, no bake. Up to `fetch`, the year read; from there to `cut`, the work
 * off this thread (`prepareYear`): the year settled in the worker (or read as the build settled it), its tribes
 * measured, and beside them its image tiles' description and their farthest tier fetched; above `cut`, the year laid
 * here. The shares of 2026-11-08, when that middle share also cut the countries' triangles (read 0.3–0.4 s, cut 0.7 s,
 * laid 0.15 s); not measured again since the image tiles.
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
 * Draw a year: its territories fetched, computed into tints and lines, baked into the texture, the fills and the borders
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
  // 1. The year's territories: from its compute in flight when the map was being prepared — joined where it stands, never
  //    a second load beside it on the one worker (ATLAS-396) — fetched otherwise. Drop out if torn down or overtaken.
  const ahead = context.computed.take(asked, context.layers.yearStamp())
  // Not computed ahead: every file of the map started now, beside its territories — not one wave after the other.
  if (ahead === null) context.startYearFiles(asked)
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
  // Taken from the register, the cut is this change's: closed when it is overtaken, as after the bake (Copilot's review
  // of PR #7) — no one else lays it (`prepareAside` checks the register holds it still).
  if (context.isDisposed() || !isCurrent()) return discardCut(cut)
  // 2. The year's tints and traced lines: from the compute's grid, or — for a year the fills paint — straight from it,
  //    its territories then settled and cut in the worker, each step said on the bar as it starts (`prepareYear`).
  const exact = yearPaintsExactFills(context.dev, loaded)
  // A year the fills paint traces nothing: its lines and tints are settled from its anchors, in the worker.
  const result = exact
    ? await releaseGrid(context)
    : await gridYearResult(
        context,
        loaded,
        scaleProgress(report, POLITICAL_SPLIT.fetch, POLITICAL_SPLIT.compute)
      )
  if (context.isDisposed() || !isCurrent()) return discardCut(cut)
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
 * @param year - the year asked, its territories and what the compute settled
 * @param year.asked - the year asked for
 * @param year.loaded - its territories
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
  if (context.isDisposed() || !isCurrent()) return discardCut(cut)
  // 4. Lay the year — this thread's own work, held in one block: its step is said and painted first (ATLAS-333).
  report(yearPaintsExactFills(dev, loaded) ? EXACT_SPLIT.cut : POLITICAL_SPLIT.bake, 'borders')
  await context.afterPaint()
  if (context.isDisposed() || !isCurrent()) return discardCut(cut)
  // How the year is settled, decided before anything moves: a defect here leaves the map as it was (review QUAL-002).
  const settle = settlerOf(context, loaded, cut, result)
  // From here to the end, no wait: the year on screen is set aside and the new one laid in one go, so a year overtaken
  // or failing leaves the map — and the years set aside — as they were (reviews QUAL-001, ARCH-001).
  if (asked !== sources.askedYear) setShownYearAside(context)
  // The year and its lines change together: a redraw between the two would read one year's pairs against the
  // other's territories, or one kind of year's patterns against the other kind's lines.
  sources.regionSet = loaded
  settle()
  // The worker's work, once the sources hold the year it was done for: laying the tribes measures nothing here.
  if (cut !== null) primeWorkerCut(context, cut)
  // The fills — from the year's image tiles, fetched as the camera looks — and the border lines.
  const endFills = startStep(context.clock, asked, 'fills')
  layFills(context, asked, cut)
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
 * Lay a year's fills from its image tiles; and the reader told when the year the build settled was not this map's.
 * @param context - the pipeline's world
 * @param year - the year
 * @param cut - what was prepared for it; `null` when nothing was
 */
function layFills(context: PipelineContext, year: number, cut: WorkerCut | null): void {
  context.layers.rebuildFills()
  // The map is not out of date for the reader to mind before it is on screen: told once its fills are laid.
  if (cut?.staleFiles === true) context.ui.reportStaleMap(year)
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
 * Hand the map what was prepared for a year, once the sources hold it: its image tiles, which its fills are laid from,
 * and its tribes' patches, measured in the worker.
 * @param context - the pipeline's world
 * @param cut - what was prepared for it
 */
export function primeWorkerCut(context: PipelineContext, cut: WorkerCut): void {
  context.sources.imageTiles = cut.tiles
  context.layers.primeTileSeed({ meta: cut.tiles, tiles: cut.seed })
  if (cut.tribes !== null) context.layers.primeTribeCut(cut.grid, cut.tribes)
}

/**
 * What a year needs before it can be laid in one go, both off this thread and side by side (ATLAS-333): the terrain
 * re-baked with its colours, in the share's bake slice — unless the fills paint the year and the bare terrain they lie
 * on is already on the relief, which that bake would give back pixel for pixel — and, for a year the fills paint, its
 * image tiles' description, the year settled and its tribes measured (or read as the build prepared them).
 *
 * **A year without its image tiles is not shown** (the dev, 2026-12-14): the page does not paint them — their
 * description missing, or painted from another state of the map, fails the year, its message naming the command.
 * @param context - the pipeline's world
 * @param loaded - the year's territories
 * @param report - where the bake's progress goes
 * @returns what was prepared, or `null` when the texture carries the year or no relief is in yet — the fills then say
 *   what they wait for, as they always did
 * @throws what the bake, the settling or the tiles' description throws — the caller tells it as the year's failure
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
  if (!exact || heightmap === null || authored === undefined) {
    await bake
    return null
  }
  const bounds = authored.bbox
  const grid = meshVertexGrid(heightmap.meta, dev.relief.segments)
  // Each of the worker's steps said on the bar as it starts (EHA-595).
  const steps = workerSteps(report, { from: EXACT_SPLIT.fetch, to: EXACT_SPLIT.cut })
  steps.overlaps()
  // The year's key, made once and only when a generated file came to be checked against it.
  let made: string | null = null
  const key = (): string => (made ??= overlapsKey(authored.year))
  // The year as the build prepared it, when the site holds it for this very map: nothing settled, no tribe measured.
  const prepared = readyYearFor(context, loaded, { key, grid })
  const settling = prepared
    .then(({ ready }) => ready?.settled ?? settleInWorker(context, loaded, authored))
    // The tribes are said next only when the year has some to measure.
    .then((year) => (year.tribes.length > 0 ? steps.settled(year) : year))
  const [, { tiles, seed }, settled, tribes, { stale }] = await Promise.all([
    bake,
    yearImageTiles(context, loaded.year, key),
    settling,
    yearTribes(context, loaded, { prepared, settling, bounds, grid }).then(steps.tribesDone),
    prepared,
  ])
  return { grid, tiles, seed, staleFiles: stale, tribes, settled }
}

/**
 * A year's image tiles' description — refused when it was painted from another state of the map than the one read —
 * and its farthest tier's tiles, fetched now: the net under every other tier, so the year is never shown without its
 * countries (`files/plans/atlas/image-tiles.md` § 3; 1400: 21 tiles, 365 kB).
 * @param context - the pipeline's world
 * @param year - the year
 * @param key - makes the key of the year's files
 * @returns the description and the farthest tiles, decoded, by key
 * @throws when the description is missing, unreadable, or of another state of the map; or a farthest tile does not
 *   come — the year's failure
 */
async function yearImageTiles(
  context: PipelineContext,
  year: number,
  key: () => string
): Promise<Pick<WorkerCut, 'tiles' | 'seed'>> {
  const source = context.assets.imageTiles
  const tiles = await source.meta(year)
  if (tiles.key !== key()) throw new Error(missingTilesMessage(year))
  // Each tile decoded, in one wait: one that does not come fails the year.
  const farthest = await Promise.all(
    tilesIn(tiles, 0, WHOLE_MAP).map(async ([tier, tx, ty]): Promise<[string, TileImage]> => [
      tileKey(tier, tx, ty),
      await source.tile(year, [tier, tx, ty]),
    ])
  )
  const seed = new Map(farthest)
  return { tiles, seed }
}

/**
 * A year as the build prepared it — settled, its tribes measured — when the site holds it for what the page shows now.
 * @param context - the pipeline's world
 * @param loaded - the year's territories
 * @param page - the year's key and the relief's grid
 * @param page.key - makes the key of the year's files
 * @param page.grid - the relief's subdivision
 * @returns the prepared year, or `null` when the worker computes; and whether a file was missing or unreadable
 */
async function readyYearFor(
  context: PipelineContext,
  loaded: RegionSet,
  page: { key: () => string; grid: FillGrid }
): Promise<{ ready: ReadyYear | null; stale: boolean }> {
  const { dev, sources } = context
  // Read now, before the wait: the stamp is of the settings the year was asked under.
  const palette = politicalPalette(dev.political)
  const { reachKm, claimReachKm, spill } = tribeCutSettings(dev)
  const read = readyYearOfPage(
    await context.assets.readyYear.load(loaded.year),
    {
      hasLandMask: sources.landMask !== null,
      stamp: () =>
        readyYearStamp({
          key: page.key(),
          palette,
          grid: page.grid,
          tribes: { reachKm, claimReachKm, spill },
        }),
    },
    loaded.year
  )
  return { ready: read.kind === 'file' ? read.ready : null, stale: read.kind === 'stale' }
}

/**
 * A year's tribes: as the build measured them, or measured in the worker once the settling has coloured them.
 * @param context - the pipeline's world
 * @param loaded - the authored year
 * @param year - what the build prepared, the year being settled, its frame and the relief's grid
 * @param year.prepared - the year as the build prepared it, or none
 * @param year.settling - the year being settled
 * @param year.bounds - the frame
 * @param year.grid - the relief's subdivision
 * @returns the patches and their settings; `null` for a year with no tribe
 */
async function yearTribes(
  context: PipelineContext,
  loaded: RegionSet,
  year: {
    prepared: Promise<{ ready: ReadyYear | null }>
    settling: Promise<SettledYear>
    bounds: GeoBounds
    grid: FillGrid
  }
): Promise<MeasuredTribes | null> {
  const { ready } = await year.prepared
  if (ready !== null) return readyTribes(context, ready.tribes)
  const settled = await year.settling
  return measureTribes(context, loaded, settled.tribes, { bounds: year.bounds, grid: year.grid })
}

/**
 * A year's tribes as the build measured them, under the settings of now — the ones their stamp was checked against.
 * @param context - the pipeline's world
 * @param patches - the build's patches
 * @returns the patches and the settings; `null` for a year with no tribe, which draws none
 */
function readyTribes(context: PipelineContext, patches: TribePatch[]): MeasuredTribes | null {
  return patches.length === 0 ? null : { patches, settings: tribeCutSettings(context.dev) }
}

/**
 * Settle a year in the worker — its overlaps from the build when the site holds them for it (ATLAS-399), else computed
 * there. The palette is read now: a change of it starts a newer year, which this one gives way to.
 * @param context - the pipeline's world
 * @param loaded - the year's territories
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
  /** The year's territories. */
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
 * @returns its territories when it came back; `null` when it must be built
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
 *
 * **Overtaken, it leaves the bar and the screen to the newer one** (ATLAS-641: the reader may change the date again
 * while a map loads): the bar is closed by the change still current only, and an overtaken change that fails is said in
 * the console alone — nobody waits for that map any more; asked again, its loading meets the failure and tells it.
 * @param context - the pipeline's world
 * @returns once the year is on screen, failed or overtaken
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
      drawYear(context, isCurrent, currentReport(barReport(context), isCurrent))
    )
    // Overtaken while it was laid: the bar and the names are the newer change's (Copilot's review of PR #5).
    if (drawn === null || !isCurrent()) return
    ui.progress.report(1)
    // A year put back with its names needs none placed; one left before they came gets them now, from their cache.
    if (!drawn.restored || sources.yearNames === null) {
      void timedStep(context.clock, asked, 'names', () => rebuildYearNames(context, drawn.loaded))
    }
  } catch (error: unknown) {
    // A failed fetch or compute is told as a failure of the year's file — on screen while it is the map asked for.
    if (isCurrent()) ui.reportAssetFailure('regions', error)
    else
      console.error(
        `[atlas] the map of ${String(asked)} failed after a newer one was asked — said when it is asked again.`,
        error
      )
  } finally {
    // The bar closes whether the year landed or failed — an overtaken one leaves it to the newer change.
    if (isCurrent()) ui.progress.end()
    context.held.drawing -= 1
  }
}

/**
 * Give up the change of year under way, if any — the reader went back to the map on screen (ATLAS-641): nothing is
 * laid, the bar closes, the map stays as it is.
 * @param context - the pipeline's world
 */
export function cancelPolitical(context: PipelineContext): void {
  context.politicalGate.begin()
  context.ui.progress.end()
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
 * growth only spreads each territory over the unclaimed land beside it — ~20 km past the line its author drew
 * and the atlas now draws exactly (seen 2026-10-13: Burgundy over the Alps, France over Lorraine).
 * @param dev - the live tunables
 * @param loaded - the year's territories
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
    // An authored year is painted in the Cartographer's colours, territory by territory: the editor shows what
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
