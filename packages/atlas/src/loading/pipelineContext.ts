/**
 * What the pipeline is handed by its host, and the world every one of its steps reads: the compute, the gates that let
 * only the newest result write back, the ports, the rivers waiting for the relief.
 */

import type { MapAssetSources } from './assets'
import type { ComputedYears } from './computedYears'
import type { NameCache } from './nameCache'
import type { AheadYear } from './workerCut'
import type { YearClock } from './yearTiming'
import type { MapUi } from '../app/mapUi'
import type { AtlasMessageKey } from '../i18n'
import type { MapLayers } from '../scene/layers/mapLayers'
import type { MapSources } from '../sources/mapSources'
import type { DevState } from '../tunables/devState'
import type { RiverSet } from '@europe-historical-atlas/core/data/riverSource'
import type { Translate } from '@europe-historical-atlas/core/i18n/catalogue'
import type { Locale } from '@europe-historical-atlas/core/i18n/locale'
import type { GroundRect } from '@europe-historical-atlas/core/pipeline/fillTileRanges'
import type { MapCompute } from '@europe-historical-atlas/core/pipeline/mapCompute'
import type { ComputeWorkerHandle } from '@europe-historical-atlas/core/pipeline/workerCompute'
import type { LatestOnly } from '@europe-historical-atlas/core/utils/latestOnly'

/** What the pipeline needs from its host. */
export interface MapPipelineDeps {
  /** The live tunables. */
  dev: DevState
  /** What has been loaded, written here as it arrives. */
  sources: MapSources
  /** What the results are hung on. */
  layers: MapLayers
  /** Where progress is shown and failures are told. */
  ui: MapUi
  /** The atlas's messages in the reader's language, for the progress captions. */
  translate: Translate<AtlasMessageKey>
  /** The page's language — the countries' names are written in it (ATLAS-448). */
  locale: Locale
  /**
   * Create the compute worker. Injected because naming a worker module is bundler-specific, and a module
   * that carries one can neither be unit-tested nor moved to another bundler.
   * @returns the worker
   */
  spawn: () => ComputeWorkerHandle
  /**
   * Wait for the page to paint the step last told, before work that holds the page (ATLAS-333) — at once in a hidden
   * tab (core's `afterPaint`). Injected: the page's frames are the host's.
   * @returns once painted
   */
  afterPaint: () => Promise<void>
  /**
   * The camera's footprint on the ground, in the map's world space — what tells which tiles of a year are in frame, to
   * lay them first (ATLAS-638). Absent, or `null` before the camera is placed: a year is laid whole, as before the
   * tiles. Injected: the camera is the host's.
   * @returns the footprint, or `null` when there is none yet
   */
  frame?: () => GroundRect | null
  /**
   * Whether the app has been torn down.
   * @returns `true` once teardown has run
   */
  isDisposed: () => boolean
  /**
   * Where the payloads come from. Each port has a working default, so a test can replace one at a time
   * — which is the only way the two-stage startup and the freshness gates can be driven at all.
   */
  assets?: Partial<MapAssetSources>
  /**
   * Where a change of year's steps are measured (ATLAS-333) — the browser's `performance` unless a test hands its own.
   */
  clock?: YearClock
}

/** Everything a pipeline call reads, including the compute it may have had to replace. */
export interface PipelineContext extends MapPipelineDeps {
  /**
   * The computes, held in a box because a dying worker is replaced by the inline implementation: the map's, and
   * the names' own (ATLAS-301) — placing a year's names holds a worker for seconds, and a bake asked meanwhile must
   * not wait behind them.
   */
  box: { compute: MapCompute; names: MapCompute }
  /** The names' face, loading or loaded — asked once for the pipeline's life. */
  nameFace: Promise<void> | null
  /** Only the newest bake may write back. */
  bakeGate: LatestOnly
  /** Only the newest year may write back — its own gate, or a bake would needlessly cancel a year. */
  politicalGate: LatestOnly
  /** Only the newest names may write back — asked by a year, or again by the panel. */
  namesGate: LatestOnly
  /** The five payload ports, defaults filled in. */
  assets: MapAssetSources
  /**
   * Start a map's files but its polities — the year the build prepared, its fills by tile, its names — for its steps
   * to take as they come to them (`earlyFiles`).
   * @param year - the map's year
   */
  startYearFiles: (year: number) => void
  /** Let go of the files started and not taken (`earlyFiles`) — at the pipeline's teardown. */
  clearYearFiles: () => void
  /** The rivers once loaded, held until the relief is there to check their ground against. */
  pendingRivers: { set: RiverSet | null }
  /**
   * What the map's compute and the relief hold, so a change of year redoes only what differs (ATLAS-333): whether the
   * compute holds a year's grid — which tints any bake — and whether the texture on the relief is the bare terrain.
   * An authored year needs neither the grid nor a new bake when the bare terrain is already there. And how many changes
   * of year are being drawn: a map prepared in the background is never laid while one is (ATLAS-333).
   */
  held: { grid: boolean; bareTexture: boolean; drawing: number }
  /** The names already placed, by year content and settings — a year seen again comes back without its placement. */
  nameCache: NameCache
  /** The years being computed ahead, so a click on one joins its compute rather than starting another (ATLAS-396). */
  computed: ComputedYears<AheadYear>
  /** Where a change of year's steps are measured, the default filled in. */
  clock: YearClock
}
