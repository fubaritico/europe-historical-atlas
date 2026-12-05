/**
 * A year's fills laid where the reader looks first (ATLAS-638, `files/plans/atlas/tiles.md`): the tiles under the
 * camera's footprint in a first lot, which the year is laid with, then every other tile in a second lot, which joins
 * the year's layer when it comes. Each lot is laid from the build's distances filed by tile (`bands.tiles.bin`).
 *
 * **A file missing or unreadable never fails the year** (the dev, 2026-12-05): the worker measures, the map is shown,
 * and the reader is told on screen that the generated map is not up to date (`stale`).
 */

import { tileCount, tileGrid } from '@europe-historical-atlas/core/geo/tileGrid'
import {
  FILL_TILE_CELLS,
  tilesOnGround,
} from '@europe-historical-atlas/core/pipeline/fillTileRanges'

import { WORLD_WIDTH } from '../../scene/world'
import { tileBandsOnGrid } from '../bakedTileBandsSource'

import type { FillLayer } from '../../scene/political/fills/fillLayer'
import type { PipelineContext } from '../pipelineContext'
import type { WorkerCut } from '../workerCut'
import type { BakedBands } from '@europe-historical-atlas/core/pipeline/bakedBands'
import type { FillArrays } from '@europe-historical-atlas/core/pipeline/fillBuffers'
import type { FillGrid } from '@europe-historical-atlas/core/pipeline/fillTriangles'

/** A year's fills as the worker hands them: the lot the year is laid with, and what follows it. */
export type LaidLots = Pick<WorkerCut, 'fillArrays' | 'rest' | 'staleFiles'>

/** One lot of a year's tiles, as it is asked of the worker. */
export interface TileLot {
  /** The step its wait is measured under: `cut` for the lot the year waits for, `rest` for the one that follows. */
  readonly step: 'cut' | 'rest'
  /** The tiles to lay. */
  readonly tiles: readonly number[]
  /** Each tile's distances as the build filed them, in the tiles' order; `null` when the worker measures. */
  readonly bakedTiles: (BakedBands | null)[] | null
}

/** The tiles of a year in two lots: those in frame, and the others. */
export interface FrameLots {
  /** The tiles under the camera's footprint. */
  readonly first: number[]
  /** Every other tile of the grid. */
  readonly rest: number[]
}

/** The two lots with the build's distances for them, or the reason there are none. */
export interface LotBlocks extends FrameLots {
  /** Each tile in frame's distances, in the lot's order; `null` when the worker measures. */
  readonly firstBaked: (BakedBands | null)[] | null
  /** Each other tile's distances, in the lot's order; `null` when the worker measures. */
  readonly restBaked: (BakedBands | null)[] | null
  /** Whether the file was missing or unreadable: the map is laid all the same, and the reader is told. */
  readonly stale: boolean
}

/**
 * The tiles in frame and the others, from the camera's footprint on the ground.
 * @param context - the pipeline's world, read for the camera's footprint
 * @param relief - the relief the fills are laid on
 * @param relief.grid - its subdivision
 * @param relief.worldDepth - the map plane's depth on Z
 * @returns the two lots; `null` when the year is to be laid whole — the host hands no camera, the camera is not placed
 *   yet, or its frame holds no tile or every tile, where two lots would be one
 */
export function frameLots(
  context: Pick<PipelineContext, 'frame'>,
  relief: { grid: FillGrid; worldDepth: number }
): FrameLots | null {
  const footprint = context.frame?.() ?? null
  if (footprint === null) return null
  const tiles = tileGrid(relief.grid, FILL_TILE_CELLS)
  const first = tilesOnGround(
    footprint,
    { worldWidth: WORLD_WIDTH, worldDepth: relief.worldDepth },
    tiles
  )
  const count = tileCount(tiles)
  if (first.length === 0 || first.length === count) return null
  const inFrame = new Set(first)
  const rest = Array.from({ length: count }, (_, tile) => tile).filter((tile) => !inFrame.has(tile))
  return { first, rest }
}

/**
 * The build's distances for a year's two lots of tiles, read from the file the build filed by tile.
 *
 * Never the year's failure: a file missing or unreadable, or one of its blocks that does not read, leaves the worker
 * measuring — said in the console, and told on screen once the year is laid (`stale`).
 * @param context - the pipeline's world, read for the file's source
 * @param year - the year
 * @param grid - the grid the page cuts the fills on
 * @param lots - the tiles in frame and the others
 * @returns the lots with their distances
 */
export async function tileBlocks(
  context: Pick<PipelineContext, 'assets'>,
  year: number,
  grid: FillGrid,
  lots: FrameLots
): Promise<LotBlocks> {
  const read = tileBandsOnGrid(
    await context.assets.bakedTileBands.load(year),
    { grid, tileCells: FILL_TILE_CELLS },
    year
  )
  if (read.kind !== 'file')
    return { ...lots, firstBaked: null, restBaked: null, stale: read.kind === 'stale' }
  try {
    const blocksOf = (tiles: readonly number[]): (BakedBands | null)[] =>
      tiles.map((tile) => read.bands.tile(tile))
    return {
      ...lots,
      firstBaked: blocksOf(lots.first),
      restBaked: blocksOf(lots.rest),
      stale: false,
    }
  } catch (error: unknown) {
    // A block of the file that does not read: the same answer as a file that does not (the dev, 2026-12-05).
    console.error(
      `[atlas] ${String(year)}: a tile of its bands filed by tile could not be read — measured here.`,
      error
    )
    return { ...lots, firstBaked: null, restBaked: null, stale: true }
  }
}

/**
 * A year's fills laid in two lots: the tiles in frame, awaited — the year is laid with them — then the others, asked
 * as soon as the first are back and left to come.
 * @param lay - lays one lot in the worker
 * @param year - the year, named in what is said
 * @param blocks - the two lots and the build's distances for them
 * @returns the tiles in frame's fills, and the others' on their way
 * @throws what laying the tiles in frame throws — the caller tells it as the year's failure
 */
export async function layFrameFirst(
  lay: (lot: TileLot) => Promise<FillArrays>,
  year: number,
  blocks: LotBlocks
): Promise<LaidLots> {
  const fillArrays = await lay({ step: 'cut', tiles: blocks.first, bakedTiles: blocks.firstBaked })
  const rest = lay({ step: 'rest', tiles: blocks.rest, bakedTiles: blocks.restBaked })
  // Said here once, whoever waits for it or no one: a year overtaken before it is laid has no one to tell on screen.
  rest.catch((error: unknown) => {
    console.error(`[atlas] ${String(year)}: its tiles out of frame could not be laid.`, error)
  })
  return { fillArrays, rest, staleFiles: blocks.stale }
}

/**
 * Leave a year's other tiles to join its layer as they come: added to the very layer its tiles in frame were laid in,
 * wherever it is by then — on screen, or set aside with its year.
 *
 * **When they cannot be laid**, the year holds its tiles in frame alone. Still on screen, the reader is told, as of a
 * year that does not load. No longer on screen, nothing is told — the reader is looking at another map — and the year
 * is freed from the years set aside, so that it is built again when asked rather than brought back with holes (review
 * QUAL-001); the console line is `layFrameFirst`'s.
 * @param context - the pipeline's world
 * @param year - the year
 * @param layer - the layer its tiles in frame were laid in
 * @param rest - the other tiles' fills, on their way
 */
export function joinRest(
  context: Pick<PipelineContext, 'layers' | 'ui' | 'isDisposed' | 'sources'>,
  year: number,
  layer: FillLayer,
  rest: Promise<FillArrays>
): void {
  rest.then(
    (arrays) => {
      if (context.isDisposed()) return
      if (!context.layers.addFills(layer, arrays))
        console.warn(
          `[atlas] ${String(year)}: its tiles out of frame came for a layer already freed — dropped.`
        )
    },
    (error: unknown) => {
      if (context.isDisposed()) return
      if (context.sources.askedYear === year) context.ui.reportAssetFailure('regions', error)
      else context.layers.forgetYear(year)
    }
  )
}
