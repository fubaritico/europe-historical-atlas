/**
 * What the map's layers are, and what they are drawn from: the handle of every layer on screen, and the context each
 * family's builder (`map…Layer`, in the family's folder) is handed. Nothing here draws.
 */

import type { MapSources } from '../../sources/mapSources'
import type { DevState } from '../../tunables/devState'
import type { BannerLayer } from '../banner/mapBannerLayer'
import type { MakeCanvas } from '../banner/nameBoard'
import type { Idle } from '../banner/warmUp'
import type { BlurMethod } from '../blur/blurMethod'
import type { DrawCityLabel } from '../cities/cityLabel'
import type { CompassRose } from '../decor/rose/compassRose'
import type { DrawSeaLabel } from '../decor/seas/seaLabel'
import type { SeaNameLayer } from '../decor/seas/seaNameLayer'
import type { DetailState } from '../detail/detailView'
import type { EventMarkers } from '../events/markers'
import type { PreviewIcon } from '../events/previewIcons'
import type { LineLayer } from '../lines/lineLayer'
import type { LevelledBorderLayer } from '../political/borders/levelledBorderLayer'
import type { HatchLayer } from '../political/hatches/hatchLayer'
import type { ImageTileLayer } from '../political/imageTiles/imageTileLayer'
import type { TileImage, TileStore } from '../political/imageTiles/tileCache'
import type { TileLoadError } from '../political/imageTiles/tileFetcher'
import type { GroundView, TileAt } from '../political/imageTiles/tileFrame'
import type { NameLayer } from '../political/names/nameLayer'
import type { TribeCutKey } from '../political/tribes/tribeCutKey'
import type { TribeLayer } from '../political/tribes/tribeLayer'
import type { DrapeProjection } from '../relief/drapeProjection'
import type { LandTextures } from '../relief/landTextures'
import type { MapEdge } from '../relief/mapEdge'
import type { ReliefMesh } from '../relief/reliefMesh'
import type { FrameLabels } from '../sheet/frameLabels'
import type { GraticuleFrame } from '../sheet/graticuleFrame'
import type { MapTitle } from '../sheet/mapTitle'
import type { PaperSheet } from '../sheet/paperSheet'
import type { RiverLayer } from '../waters/riverLayer'
import type { Locale } from '@europe-historical-atlas/core/i18n/locale'
import type { ImageTilesMeta } from '@europe-historical-atlas/core/pipeline/imageTiles'
import type { TribePatch } from '@europe-historical-atlas/core/pipeline/tribePatches'
import type { DataTexture, Object3D, Scene, Texture } from 'three'

/** Every layer currently on screen, or `null` where one has not been built yet. */
export interface LayerHandles {
  /** The terrain itself. */
  relief: ReliefMesh | null
  /** The wall around its edge, which makes it a slab rather than a surface. */
  edge: MapEdge | null
  /** The baked look hanging on it, managed apart from the mesh: a retune is a texture swap, not a rebuild. */
  texture: Texture | null
  /** The land mask on the GPU, which the tints read to stop on the coast (CORE-421) — made once, at first need. */
  land: LandTextures | null
  /** The drawn shoreline. */
  coastline: LineLayer | null
  /** The portolan rhumb web. */
  rhumb: LineLayer | null
  /** The river network. */
  rivers: RiverLayer | null
  /**
   * The political line work — frontier, casing and core — behind one handle like any other overlay, one
   * composed layer per split level of homage inside it.
   */
  borders: LevelledBorderLayer | null
  /**
   * An authored year's territories laid from its image tiles (`files/plans/atlas/image-tiles.md`), or `null` when the
   * texture carries them.
   */
  fills: ImageTileLayer | null
  /** The tribes' colour fading at their limit (ATLAS-258), or `null` when there is none to draw. */
  tribes: TribeLayer | null
  /** The overlaps hatched in their territories' colours (ATLAS-399), or `null` when there is none to draw. */
  hatches: HatchLayer | null
  /**
   * The last tribe patches built, and what from (`mapTribeLayer`'s key): they depend on the year, the grid and the land, not the heights, so a height-curve slider re-lays them
   * instead of measuring every distance again.
   */
  tribeCut: { key: TribeCutKey; patches: TribePatch[] } | null
  /** The countries' names (ATLAS-301), or `null` before the year's names and their sheet are in. */
  names: NameLayer | null
  /** The events pinned on the relief (CMS-224), or `null` when there is none to pin. */
  events: EventMarkers | null
  /** The territory's banner the pointer raises (ATLAS-611), built with the layers. */
  banner: BannerLayer | null
  /** The compass rose. */
  compass: CompassRose | null
  /** The seas' names (ATLAS-440), or `null` before the relief's frame and the names' face are in. */
  seaNames: SeaNameLayer | null
  /** The vellum the map is printed on. */
  sheet: PaperSheet | null
  /** The graduated border between the map and its margin. */
  frame: GraticuleFrame | null
  /** The degrees written in the margin, or `null` when the frame carries none. */
  labels: FrameLabels | null
  /** The atlas's name, printed in the margin below the map. */
  title: MapTitle | null
  /** The sheet's baked vellum, managed apart from the mesh it hangs on. */
  sheetTexture: DataTexture | null
}

/** What the layers read and draw into. */
export interface MapLayersDeps {
  /** The scene every layer is added to. */
  scene: Scene
  /** The scene drawn over the map, its depth cleared, with its own lights — where the territory's banner stands. */
  overlay: Scene
  /** The live tunables. */
  dev: DevState
  /** What has been loaded so far. */
  sources: MapSources
  /**
   * How the map's blurs are drawn (ATLAS-304): the standard draws each with images of its own; a lighter method may be
   * injected instead. Handed over: the layers free it with themselves.
   */
  blurMethod: BlurMethod
  /**
   * How a city's name is drawn (`cities/cityLabel`): made once by the composition root, so its face is loaded once for
   * the session, whatever the layers rebuild.
   */
  cityLabels: DrawCityLabel
  /** How a sea's name is drawn (`decor/seas/seaLabel`, ATLAS-440): made once by the composition root, as the cities'. */
  seaLabels: DrawSeaLabel
  /** Where the territory's banner gets the canvas its name is written on (ATLAS-611): the page's, or a test's. */
  makeCanvas: MakeCanvas
  /**
   * How many device pixels a CSS pixel is on the screen — the banner's name is drawn at its size there (ATLAS-611).
   * @returns the ratio: the page's, or a test's
   */
  pixelRatio: () => number
  /** The page's idle moments, when the territory's banner prepares its models and centres ahead (`app/pageIdle`). */
  idle: Idle
  /**
   * Whether the territory's banner is built (ATLAS-611, the dev's switch, `main.ts`): `false`, no banner layer at all —
   * its handle stays `null`, and the pointer rests on nothing.
   */
  territoryBanners: boolean
  /** Where the years' image tiles come from and go to: the store every map shares, how a tile is fetched, who is told. */
  imageTiles: ImageTilesPort
  /**
   * The camera's footprint on the ground, where it stands and how it projects, in the map's world space — the tiles
   * under the footprint are the ones fetched, each at the tier its distance to the camera calls for.
   * @returns the view, or `null` before the camera is placed
   */
  groundView: () => GroundView | null
  /** The reader's language, the seas' names written in it (ATLAS-440, the dev: *"multilingual"*). */
  locale: Locale
  /**
   * Icons stood on the map at places no event names: the dev's preview (`app/preview`), asked for by the page's
   * address, empty otherwise. Stood with the events, whatever the year asked.
   */
  previewIcons: readonly PreviewIcon[]
  /**
   * Send objects to the GPU unseen (`app/gpuUpload`, ATLAS-396): a map prepared in the background, so its first showing
   * uploads nothing. The renderer's, handed in by the composition root — the layers never hold the renderer.
   */
  uploadUnseen: (objects: readonly Object3D[]) => void
}

/** The image tiles' world, handed by the composition root. */
export interface ImageTilesPort {
  /** The store of tiles on the GPU, shared by every year's layer: freed with the layers. */
  readonly store: TileStore
  /**
   * Fetch one of a year's tiles.
   * @param year - the year
   * @param at - the tile
   * @returns the tile, decoded by the browser
   * @throws a `TileLoadError`
   */
  readonly load: (year: number, at: TileAt) => Promise<TileImage>
  /** A tile placed: the map must be drawn again. */
  readonly landed: () => void
  /**
   * A tile of a year given up — said once per year's layer: the reader is told.
   * @param year - the year
   * @param error - its last failure
   */
  readonly giveUp: (year: number, error: TileLoadError) => void
  /**
   * A year's layer built anew: a failure the one it replaces gave up is no longer the reader's to hear — the new layer
   * tells its own (Copilot's review of PR #7).
   * @param year - the year
   */
  readonly renewed: (year: number) => void
  /**
   * The time, ms.
   * @returns now
   */
  readonly now: () => number
  /**
   * The most tiles of a year in frame at once, past its farthest tier's — the room the store keeps for them: a view
   * that would want more takes its far side coarser.
   */
  readonly frameTiles: number
}

/** The layers plus the things they need, passed to every builder instead of captured in a closure. */
export interface LayerContext extends MapLayersDeps {
  /** How a grid coordinate becomes a world position, flat or draped. */
  projection: DrapeProjection
  /** The live handles, mutated in place as layers are rebuilt. */
  handles: LayerHandles
  /**
   * How far the year's layers have come in — the countries, their borders, their names and the events — `0` hidden,
   * `1` whole: what they fade in with at startup, over the relief shown first (the dev, 2026-10-29). Applied by every
   * frame, multiplied into each layer's own opacity.
   */
  reveal: { value: number }
  /** The level of detail across frames (`scene/detail`): what the vassals, the names' watermark and the cities show. */
  detail: DetailState
  /**
   * The farthest tier's tiles of the year about to be laid, fetched with it (`TileSeed`): placed by the next fills built
   * from that very description, then let go — `null` otherwise.
   */
  tileSeed: TileSeed | null
}

/** A year's farthest tiles, fetched before it is laid, so it is never shown without its countries. */
export interface TileSeed {
  /** The description they belong to — the very object the sources hold once the year is installed. */
  readonly meta: ImageTilesMeta
  /** Each tile, decoded by the browser, by its key (`tileKey`). */
  readonly tiles: ReadonlyMap<string, TileImage>
}
