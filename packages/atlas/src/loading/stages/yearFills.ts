/**
 * A year's fills laid in the worker (ATLAS-396, ATLAS-398): the whole year in one request, or — for a year the reader
 * waits for — its tiles in frame first and the others after (ATLAS-638, `frameFirst`).
 */

import { FILL_TILE_CELLS } from '@europe-historical-atlas/core/pipeline/fillTileRanges'
import { vassalBandCut } from '@europe-historical-atlas/core/pipeline/vassalBands'

import { WORLD_WIDTH } from '../../scene/world'
import { bandsOnGrid } from '../bakedBandsSource'
import { timedStep } from '../yearTiming'

import { frameLots, layFrameFirst, tileBlocks } from './frameFirst'

import type { LaidLots, TileLot } from './frameFirst'
import type { PipelineContext } from '../pipelineContext'
import type { workerSteps } from '../workerSteps'
import type { RegionSet } from '@europe-historical-atlas/core/data/regionSource'
import type { GeoBounds } from '@europe-historical-atlas/core/geo/mercator'
import type { BakedBands } from '@europe-historical-atlas/core/pipeline/bakedBands'
import type { FillArrays } from '@europe-historical-atlas/core/pipeline/fillBuffers'
import type { FillGrid } from '@europe-historical-atlas/core/pipeline/fillTriangles'
import type { SettledYear } from '@europe-historical-atlas/core/pipeline/settleYear'
import type { VassalBandCut } from '@europe-historical-atlas/core/pipeline/vassalBands'

/**
 * A year's fills laid in the worker once it is settled: whole, or its tiles in frame first (ATLAS-638).
 *
 * The bands' distances measured ahead are fetched beside the settling. For a year laid whole, the whole year's: the
 * build's on the built site, where a file that does not arrive fails the year (ATLAS-407); on the dev server, those of
 * a year baked ahead (ATLAS-598) — none, or some measured on another grid than the panel's, and the worker measures.
 * For a year laid by its tiles in frame, the ones filed by tile, and only those.
 * @param context - the pipeline's world
 * @param loaded - the authored year
 * @param year - the year's settling, its relief, its frame, and whether the tiles in frame come first
 * @param year.settling - the year being settled in the worker
 * @param year.relief - the relief the fills are laid on: its grid, its heights, the plane's depth
 * @param year.relief.grid - its subdivision
 * @param year.relief.heights - its height at every node
 * @param year.relief.worldDepth - the map plane's depth on Z
 * @param year.frameFirst - `true` to lay the tiles in frame first
 * @param year.bounds - the frame the year's rings were projected against
 * @param year.polities - its registry's polities, which say who wears the band
 * @param steps - the worker's steps, said on the bar as each starts
 * @returns the lot the year is laid with, and what follows it
 */
export function laidLots(
  context: PipelineContext,
  loaded: RegionSet,
  year: {
    settling: Promise<SettledYear>
    relief: { grid: FillGrid; heights: Float32Array; worldDepth: number }
    frameFirst: boolean
    bounds: GeoBounds
    polities: Parameters<typeof vassalBandCut>[1]
  },
  steps: ReturnType<typeof workerSteps>
): Promise<LaidLots> {
  const { settling, relief, bounds } = year
  const { grid } = relief
  // Which tiles are in frame, read now, before any wait: the year is laid where the reader looks when they ask.
  const lots = year.frameFirst ? frameLots(context, relief) : null
  const bands =
    lots === null
      ? context.assets.bakedBands
          .load(loaded.year)
          .then((baked) => bandsOnGrid(baked, grid, loaded.year))
      : Promise.resolve(null)
  const blocks =
    lots === null ? Promise.resolve(null) : tileBlocks(context, loaded.year, grid, lots)
  return Promise.all([settling, bands, blocks])
    .then(([settled, baked, byTile]) => {
      steps.cut()
      const cut = vassalBandCut(loaded.regions, year.polities, bounds)
      const lay = (lot?: TileLot): Promise<FillArrays> =>
        layYearFills(context, loaded, { year: settled, cut, baked }, relief, lot)
      return byTile === null ? lay().then(wholeYear) : layFrameFirst(lay, loaded.year, byTile)
    })
    .then(steps.cutDone)
}

/**
 * A year laid whole: one lot, nothing after it.
 * @param fillArrays - the whole year's fills
 * @returns the lots
 */
function wholeYear(fillArrays: FillArrays): LaidLots {
  return { fillArrays, rest: null, staleBands: false }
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
