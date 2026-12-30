/**
 * What the worker prepares for a year, in a file of its own so the pipeline's context and its stages can both name it
 * (ATLAS-396): the stages build it, the context's register of years computed ahead holds it.
 */

import type { TileImage } from '../scene/political/imageTiles/tileCache'
import type { MeasuredTribes } from '../scene/political/tribes/mapTribeLayer'
import type { RegionSet } from '@europe-historical-atlas/core/data/regionSource'
import type { FillGrid } from '@europe-historical-atlas/core/pipeline/fillTriangles'
import type { ImageTilesMeta } from '@europe-historical-atlas/core/pipeline/imageTiles'
import type { SettledYear } from '@europe-historical-atlas/core/pipeline/settleYear'

/** A year prepared for its map: its image tiles' description, its tribes measured, the year settled, and the grid. */
export interface WorkerCut {
  /** The relief's subdivision the tribes were measured on. */
  readonly grid: FillGrid
  /** The year's image tiles as the build painted them — what its fills are laid from (`files/plans/atlas/image-tiles.md`). */
  readonly tiles: ImageTilesMeta
  /** Its farthest tier's tiles, fetched with it, by key (`tileKey`): placed when it is laid, then let go. */
  readonly seed: ReadonlyMap<string, TileImage>
  /**
   * Whether the year the build settled (`year.ready.bin`) was missing, unreadable or written for another state of the
   * map: the worker settled it instead, and the reader is told on screen that the generated map is not up to date (the
   * dev, 2026-12-05).
   */
  readonly staleFiles: boolean
  /** The tribes' patches, measured in the worker too, with their settings; `null` for a year with no tribe. */
  readonly tribes: MeasuredTribes | null
  /** Its colours, tints by level, exact lines and tribes. */
  readonly settled: SettledYear
}

/** A year computed ahead (ATLAS-396): its territories as read, and what the worker prepared for them. */
export interface AheadYear {
  /** The year's territories — the very object the cut was keyed by, so laying it recuts nothing. */
  readonly loaded: RegionSet
  /** What the worker prepared for them; `null` when nothing could be — a year the texture carries, no relief yet. */
  readonly cut: WorkerCut | null
  /** The settings and relief it was computed under (`MapLayers.yearStamp`), checked again before it is laid. */
  readonly stamp: string
}

/**
 * A year's read that failed while computing ahead, kept apart from a compute that failed: the first is qualified as any
 * load (the network is tried again), the second is a defect (ATLAS-396).
 */
export class AheadReadFailure extends Error {
  /**
   * @param cause - what the read threw, kept as the error's `cause`
   */
  constructor(cause: unknown) {
    super('the year could not be read ahead', { cause })
    this.name = 'AheadReadFailure'
  }
}

/**
 * Let go of what was prepared for a year that will not be laid — torn down or overtaken (Copilot's review of PR #5):
 * its farthest tiles are decoded pictures, closed here, since no layer will own them; a cut computed ahead was taken
 * from its registry, so it is this change's to close too.
 * @param cut - what was prepared, `null` when nothing was
 * @returns `null`, the year not drawn
 */
export function discardCut(cut: WorkerCut | null): null {
  for (const image of cut?.seed.values() ?? []) image.close()
  return null
}
