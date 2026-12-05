/**
 * A year's fills laid in the worker (ATLAS-396, ATLAS-398): the whole year in one request, or — for a year the reader
 * waits for — its tiles in frame first and the others after (ATLAS-638, `frameFirst`).
 */

import { tileCount, tileGrid } from '@europe-historical-atlas/core/geo/tileGrid'
import { FILL_TILE_CELLS } from '@europe-historical-atlas/core/pipeline/fillTileRanges'
import { vassalBandCut } from '@europe-historical-atlas/core/pipeline/vassalBands'

import { WORLD_WIDTH } from '../../scene/world'
import { bandsOnGrid } from '../bakedBandsSource'
import { readyTilesOf, tileFillsOfYear } from '../bakedTileFillsSource'
import { timedStep } from '../yearTiming'

import { frameLots, layFrameFirst, tileBlocks } from './frameFirst'

import type { FrameLots, LaidLots, TileLot } from './frameFirst'
import type { TileFillsRead } from '../bakedTileFillsSource'
import type { PipelineContext } from '../pipelineContext'
import type { workerSteps } from '../workerSteps'
import type { RegionSet } from '@europe-historical-atlas/core/data/regionSource'
import type { GeoBounds } from '@europe-historical-atlas/core/geo/mercator'
import type { BakedBands } from '@europe-historical-atlas/core/pipeline/bakedBands'
import type { BakedTileFills } from '@europe-historical-atlas/core/pipeline/bakedTileFills'
import type { FillArrays, ReadyTiles } from '@europe-historical-atlas/core/pipeline/fillBuffers'
import type { FillGrid } from '@europe-historical-atlas/core/pipeline/fillTriangles'
import type { SettledYear } from '@europe-historical-atlas/core/pipeline/settleYear'
import type { VassalBandCut } from '@europe-historical-atlas/core/pipeline/vassalBands'

/**
 * A year's fills laid in the worker once it is settled: read from the build's tiles when the site holds them for this
 * very map (ATLAS-638) — nothing cut, nothing measured — cut as before otherwise, and the reader told. Whole, or its
 * tiles in frame first.
 * @param context - the pipeline's world
 * @param loaded - the authored year
 * @param year - the year's settling, its relief, its frame, its files, and whether the tiles in frame come first
 * @param steps - the worker's steps, said on the bar as each starts
 * @returns the lot the year is laid with, and what follows it
 */
export function laidLots(
  context: PipelineContext,
  loaded: RegionSet,
  year: YearToLay,
  steps: ReturnType<typeof workerSteps>
): Promise<LaidLots> {
  const { relief } = year
  // Which tiles are in frame, read now, before any wait: the year is laid where the reader looks when they ask.
  const lots = year.frameFirst ? frameLots(context, relief) : null
  return readyFillsOf(context, loaded, year)
    .then((read) => {
      const cut = (said = steps): Promise<LaidLots> => layCut(context, loaded, year, lots, said)
      if (read.kind !== 'file')
        return cut().then((laid) => ({
          ...laid,
          staleFiles: laid.staleFiles || read.kind === 'stale',
        }))
      return layReady(context, loaded, { ...year, lots, fills: read.fills }, steps).catch(
        (error: unknown) => {
          // Decided by the dev (2026-12-05): a generated file that cannot be used never fails the year — cut here, and
          // the reader is told. A defect of the laying itself is met again by the cut, which tells it.
          console.error(
            `[atlas] ${String(loaded.year)}: its fills written ahead could not be laid, or its settling failed — cut here.`,
            error
          )
          // The cut's step is already on the bar: said once (review QUAL-002).
          return cut({ ...steps, cut: () => undefined }).then((laid) => ({
            ...laid,
            staleFiles: true,
          }))
        }
      )
    })
    .then(steps.cutDone)
}

/** A year to lay: its settling, its relief, its frame, and whether the tiles in frame come first. */
export interface YearToLay {
  /** The year being settled in the worker. */
  readonly settling: Promise<SettledYear>
  /** The relief the fills are laid on: its grid, its heights, the plane's depth. */
  readonly relief: { grid: FillGrid; heights: Float32Array; worldDepth: number }
  /** `true` to lay the tiles in frame first. */
  readonly frameFirst: boolean
  /** The frame the year's rings were projected against. */
  readonly bounds: GeoBounds
  /** Its three files: its registry says who wears the band. */
  readonly files: NonNullable<RegionSet['authored']>['year']
  /**
   * The key of its files (`overlapsKey`), made when first asked: it reads the whole year once.
   * @returns the key
   */
  readonly key: () => string
}

/**
 * A year's fills as the build wrote them, when they are this very map's.
 * @param context - the pipeline's world, read for the file's source
 * @param loaded - the authored year
 * @param year - its relief and its files
 * @returns the file, or why the worker cuts
 */
async function readyFillsOf(
  context: PipelineContext,
  loaded: RegionSet,
  year: YearToLay
): Promise<TileFillsRead> {
  const read = await context.assets.bakedTileFills.load(loaded.year)
  // The key is made only for a file that came: it reads the whole year once.
  if (read.kind !== 'file') return read
  return tileFillsOfYear(
    read,
    {
      grid: year.relief.grid,
      tileCells: FILL_TILE_CELLS,
      key: year.key(),
      regions: loaded.regions.length,
    },
    loaded.year
  )
}

/**
 * A year's fills laid from the build's tiles (ATLAS-638): nothing cut, nothing measured — the worker reads the tiles,
 * places their vertices on the relief and paints them in the settled tints. The tiles in frame first when the reader
 * waits for the year, every tile at once otherwise.
 * @param context - the pipeline's world
 * @param loaded - the authored year
 * @param year - its settling, its relief, the two lots of tiles or `null` for the whole year, and the build's file
 * @param steps - the worker's steps, said on the bar as each starts
 * @returns the lot the year is laid with, and what follows it
 * @throws when a tile does not inflate or does not read, or the laying fails — the caller cuts instead
 */
async function layReady(
  context: PipelineContext,
  loaded: RegionSet,
  year: YearToLay & { lots: FrameLots | null; fills: BakedTileFills },
  steps: ReturnType<typeof workerSteps>
): Promise<LaidLots> {
  const { relief, lots, fills } = year
  const every = Array.from(
    { length: tileCount(tileGrid(relief.grid, FILL_TILE_CELLS)) },
    (_, tile) => tile
  )
  const first = lots?.first ?? every
  const [settled, ready] = await Promise.all([year.settling, readyTilesOf(fills, first)])
  steps.cut()
  // The outlines stay here: the ready tiles hold the cut, and the worker reads the regions for their count alone.
  const regions = loaded.regions.map(() => ({ rings: [] }))
  const lay = (step: 'cut' | 'rest', tiles: readonly number[], readyTiles: ReadyTiles) =>
    timedStep(context.clock, loaded.year, step, () =>
      context.box.compute.layFills({
        regions,
        tintLevels: settled.tintLevels,
        bandDepths: settled.bandDepths,
        band: null,
        worldWidth: WORLD_WIDTH,
        tileCells: FILL_TILE_CELLS,
        tiles,
        readyTiles,
        ...relief,
      })
    )
  const fillArrays = await lay('cut', first, ready)
  if (lots === null) return { fillArrays, rest: null, staleFiles: false }
  const rest = readyTilesOf(fills, lots.rest)
    .then((tiles) => lay('rest', lots.rest, tiles))
    .catch((error: unknown) =>
      cutRest(context, loaded, { ...year, settled, rest: lots.rest }, error)
    )
  // Said here once, whoever waits for it or no one (`layFrameFirst`'s rule).
  rest.catch((error: unknown) => {
    console.error(
      `[atlas] ${String(loaded.year)}: its tiles out of frame could not be laid.`,
      error
    )
  })
  return { fillArrays, rest, staleFiles: false }
}

/**
 * A year's tiles out of frame cut in the worker, when the build's could not be laid (review QUAL-001, 2026-12-05): a
 * generated file that cannot be used never fails the year (the dev, 2026-12-05) — said in the console, the tiles cut
 * and measured as before the build wrote them, and the reader told, the year still on screen, that the generated map
 * is not up to date. The tiles in frame are already laid from the file: the flag they went with said nothing.
 * @param context - the pipeline's world
 * @param loaded - the authored year
 * @param year - its relief, its frame, its files, the year settled and the tiles to cut
 * @param error - why the build's tiles could not be laid
 * @returns the tiles' fills
 */
function cutRest(
  context: PipelineContext,
  loaded: RegionSet,
  year: YearToLay & { settled: SettledYear; rest: readonly number[] },
  error: unknown
): Promise<FillArrays> {
  console.error(
    `[atlas] ${String(loaded.year)}: its tiles out of frame written ahead could not be laid — cut here.`,
    error
  )
  if (context.sources.askedYear === loaded.year) context.ui.reportStaleMap(loaded.year)
  const cut = vassalBandCut(loaded.regions, year.files.registry.polities, year.bounds)
  return layYearFills(context, loaded, { year: year.settled, cut, baked: null }, year.relief, {
    step: 'rest',
    tiles: year.rest,
    bakedTiles: null,
  })
}

/**
 * A year's fills cut in the worker, as before the build wrote them: whole, or its tiles in frame first.
 *
 * The bands' distances measured ahead are fetched beside the settling. For a year laid whole, the whole year's: the
 * build's on the built site, where a file that does not arrive fails the year (ATLAS-407); on the dev server, those of
 * a year baked ahead (ATLAS-598) — none, or some measured on another grid than the panel's, and the worker measures.
 * For a year laid by its tiles in frame, the ones filed by tile, and only those.
 * @param context - the pipeline's world
 * @param loaded - the authored year
 * @param year - the year's settling, its relief and its frame
 * @param lots - the tiles in frame and the others; `null` for the whole year
 * @param steps - the worker's steps, said on the bar as each starts
 * @returns the lot the year is laid with, and what follows it
 */
function layCut(
  context: PipelineContext,
  loaded: RegionSet,
  year: YearToLay,
  lots: FrameLots | null,
  steps: ReturnType<typeof workerSteps>
): Promise<LaidLots> {
  const { settling, relief, bounds } = year
  const { grid } = relief
  const bands =
    lots === null
      ? context.assets.bakedBands
          .load(loaded.year)
          .then((baked) => bandsOnGrid(baked, grid, loaded.year))
      : Promise.resolve(null)
  const blocks =
    lots === null ? Promise.resolve(null) : tileBlocks(context, loaded.year, grid, lots)
  return Promise.all([settling, bands, blocks]).then(([settled, baked, byTile]) => {
    steps.cut()
    const cut = vassalBandCut(loaded.regions, year.files.registry.polities, bounds)
    const lay = (lot?: TileLot): Promise<FillArrays> =>
      layYearFills(context, loaded, { year: settled, cut, baked }, relief, lot)
    return byTile === null ? lay().then(wholeYear) : layFrameFirst(lay, loaded.year, byTile)
  })
}

/**
 * A year laid whole: one lot, nothing after it.
 * @param fillArrays - the whole year's fills
 * @returns the lots
 */
function wholeYear(fillArrays: FillArrays): LaidLots {
  return { fillArrays, rest: null, staleFiles: false }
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
 * @param lot - the tiles to lay when not the whole year (ATLAS-638), absent for the whole year
 * @returns the fills' arrays
 */
function layYearFills(
  context: PipelineContext,
  loaded: RegionSet,
  settled: { year: SettledYear; cut: VassalBandCut; baked: BakedBands | null },
  relief: { grid: FillGrid; heights: Float32Array; worldDepth: number },
  lot?: TileLot
): Promise<FillArrays> {
  const { year, cut, baked } = settled
  return timedStep(context.clock, loaded.year, lot?.step ?? 'cut', () =>
    context.box.compute.layFills({
      regions: cut.regions,
      tintLevels: year.tintLevels,
      bandDepths: year.bandDepths,
      band: cut.band,
      ...(baked === null ? {} : { bakedBands: baked }),
      worldWidth: WORLD_WIDTH,
      tileCells: FILL_TILE_CELLS,
      ...(lot === undefined ? {} : { tiles: lot.tiles }),
      ...(lot?.bakedTiles == null ? {} : { bakedTiles: lot.bakedTiles }),
      ...relief,
    })
  )
}
