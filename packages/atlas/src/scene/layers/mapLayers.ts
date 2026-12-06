/**
 * Everything drawn over the terrain, behind one handle.
 *
 * These layers were held as separate bindings in the composition root, and that is what made the root
 * grow: each one has to be disposed here, resized there and rescaled every frame, and keeping three
 * loops in step by hand is exactly the tripwire `modular-architecture.md` warns about. One object with
 * `rebuild*`, `setResolution`, `frame` and `dispose` cannot fall out of step with itself.
 *
 * It owns no data. The sources are injected and read live, so a reload or a retuned curve reaches every
 * layer without any of them holding a stale copy.
 */

import { createLatestOnly } from '@europe-historical-atlas/core/utils/latestOnly'

import { createBannerLayer } from '../banner/mapBannerLayer'
import { rebuildRhumb } from '../decor/rhumbs/mapRhumbLayer'
import { rebuildRose } from '../decor/rose/mapRoseLayer'
import { laySeaNames } from '../decor/seas/mapSeaNameLayer'
import { createDetailState } from '../detail/detailView'
import { iconCrossFade } from '../events/icons/crossFade'
import { rebuildEvents } from '../events/mapEventLayer'
import { rebuildBorders } from '../political/borders/mapBorderLayer'
import { addLaidFills, primeFillArrays, rebuildFills } from '../political/fills/mapFillLayer'
import { rebuildNames } from '../political/names/mapNameLayer'
import { primeTribeCut } from '../political/tribes/mapTribeLayer'
import { groundOf } from '../relief/groundSurface'
import { disposeRelief, rebuildRelief, setTexture } from '../relief/mapReliefLayer'
import { reliefHeights } from '../relief/reliefMesh'
import { rebuildFrame } from '../sheet/mapFrameLayer'
import { rebuildCoastline } from '../waters/mapCoastLayer'
import { rebuildRivers } from '../waters/mapRiverLayer'
import { WORLD_WIDTH } from '../world'

import { disposeHandle } from './disposeHandle'
import { frameLineWork, frameRelief } from './frameLayers'
import { createLayerProjection } from './layerProjection'
import { LAYER_ROLES, layersWithRole } from './layerRoles'
import { rebuildSurface } from './rebuildSurface'
import { createObjectIds, createYearShelf, yearStamp } from './yearShelf'

import type { LayerContext, LayerHandles, MapLayersDeps } from './layerContext'
import type { Ground } from '../../picking/groundPicker'
import type { BannerLayer } from '../banner/mapBannerLayer'
import type { CameraPose } from '../events/markers'
import type { FillLayer } from '../political/fills/fillLayer'
import type { FillArraysKey, ReliefHeights } from '../political/fills/mapFillLayer'
import type { MeasuredTribes } from '../political/tribes/mapTribeLayer'
import type { UvPoint } from '@europe-historical-atlas/core/data/coastlineSource'
import type { FillArrays } from '@europe-historical-atlas/core/pipeline/fillBuffers'
import type { DataTexture, Object3D } from 'three'

/** Every layer drawn on the scene but the relief, which is freed on its own terms. */
const DRAWN_LAYERS = [...layersWithRole('draped'), ...layersWithRole('flat')]

/** The textures held apart from the meshes they hang on. */
const TEXTURES = layersWithRole('texture')

/** The map's overlays, as one thing. */
export interface MapLayers {
  /**
   * Rebuild the terrain mesh. Needed whenever the height curve changes, since that is geometry.
   * @returns nothing
   */
  rebuildRelief: () => void
  /**
   * Hang a freshly baked texture on the relief.
   * @param texture - the baked look; the previous one is disposed
   * @returns nothing
   */
  setTexture: (texture: DataTexture) => void
  /**
   * Retrace and redraw the shoreline.
   * @returns nothing
   */
  rebuildCoastline: () => void
  /**
   * Regenerate and redraw the rhumb web.
   * @returns nothing
   */
  rebuildRhumb: () => void
  /**
   * Redrape the rivers. A no-op until the centrelines land.
   * @returns nothing
   */
  rebuildRivers: () => void
  /**
   * Redraw the political line work from the borders the compute derived.
   * @returns nothing
   */
  rebuildBorders: () => void
  /**
   * Lay an authored year's polities on the relief as geometry, or clear them when the texture carries the
   * colour. Needed after a new year, a new relief or the panel's switch.
   * @returns nothing
   */
  rebuildFills: () => void
  /**
   * Lay the year's country names on the relief (ATLAS-301). A no-op until the names and their sheet are in.
   * @returns nothing
   */
  rebuildNames: () => void
  /**
   * Stand the contribution's events on the relief. A no-op until the events are in and the map is drawn.
   * @returns nothing
   */
  rebuildEvents: () => void
  /**
   * How far the year's layers have come in, `0` hidden to `1` whole — the countries, their borders, their names and
   * the events, faded in together over the relief at startup. The next frame applies it.
   * @param share - the share of their opacity shown
   * @returns nothing
   */
  setReveal: (share: number) => void
  /**
   * Rebuild the relief, then everything laid on it — the coastline, the rivers, the borders, the fills (and the
   * tribes with them), the names and the events.
   * They read their heights off the relief's grid when they are built, so a new grid leaves them on the
   * old surface: under it in a valley, floating where the shore came down. One method, so the order lives
   * beside the layers rather than in each caller.
   * @returns nothing
   */
  rebuildSurface: () => void
  /**
   * Rebuild the compass rose, whose colours and labels are baked into its SVG.
   * @returns nothing
   */
  rebuildRose: () => void
  /**
   * Lay the seas' names (ATLAS-440), fixed, once the relief's frame is known — their face loaded first.
   * @returns nothing; a face that cannot load is said in the console, the map shown without them
   */
  rebuildSeaNames: () => void
  /**
   * Rebuild the sheet and the graduated border that frames the map.
   * @returns nothing
   */
  rebuildFrame: () => void
  /**
   * Show the relief as a wireframe.
   * @param value - whether to draw wires instead of the painted surface
   * @returns nothing
   */
  setWireframe: (value: boolean) => void
  /**
   * Repaint the coastline without retracing it.
   * @param color - the new ink
   * @returns nothing
   */
  setCoastColor: (color: string) => void
  /**
   * Repaint the rivers without redraping them.
   * @param color - the new ink
   * @returns nothing
   */
  setRiverColor: (color: string) => void
  /**
   * Repaint the rhumb web without regenerating it.
   * @param color - the new ink
   * @returns nothing
   */
  setRhumbColor: (color: string) => void
  /**
   * Fade the compass rose.
   * @param value - the new opacity
   * @returns nothing
   */
  setRoseOpacity: (value: number) => void
  /**
   * Tell every fat-line layer the viewport size, which its shader needs to size a stroke in pixels.
   * @param width - viewport width in CSS pixels
   * @param height - viewport height in CSS pixels
   * @returns nothing
   */
  setResolution: (width: number, height: number) => void
  /**
   * Bring every layer up to date for this frame's zoom.
   * @param zoom - the camera's zoom in `[0, 1]`, zoomed out at zero
   * @param pixelsPerUnit - screen pixels per world unit where the camera looks (`scene/screenScale`),
   *   which keeps a dash the same size on screen at every zoom
   * @param seconds - the time since the map started: the levels of detail fade in time, not with the zoom
   * @returns nothing
   */
  frame: (zoom: number, pixelsPerUnit: number, seconds: number) => void
  /**
   * Turn the event icons to the camera, so they always show their front, and sway them.
   * @param camera - where the camera stands and how it is turned
   * @param seconds - the time since the map started
   * @returns nothing
   */
  faceCamera: (camera: CameraPose, seconds: number) => void
  /**
   * Whether the map moves on its own at this zoom, so it must be drawn at every frame (ATLAS-304): the 3D icons, which
   * sway and turn, from the zoom they come in at; the territory's banner while it stands.
   * @param zoom - the camera's zoom in `[0, 1]`
   * @returns `true` while something animates
   */
  isAnimating: (zoom: number) => boolean
  /**
   * What a click raycasts against — the terrain itself, or `null` before it is built.
   *
   * A call rather than a handle, because the mesh is replaced whenever the height curve changes: a
   * picker holding the old one would answer about a surface no longer on screen.
   * @returns the relief mesh
   */
  pickTarget: () => Object3D | null
  /**
   * The relief as a ray walks it, for the territory's banner (ATLAS-611) — read again at each call, as `pickTarget`.
   * @returns the ground, or `null` before the relief is built
   */
  ground: () => Ground | null
  /**
   * The point of the map the reader's pointer rests on, for the territory's banner (ATLAS-611).
   * @param point - the grid point, or `null` off the map, while dragging, or gone
   * @returns nothing
   */
  pointTerritory: (point: UvPoint | null) => void
  /**
   * Set the year on screen aside, whole — its countries, tribes, hatches, borders and names taken off the scene but kept, its
   * sources emptied — so the next year is built in their place and this one can come back in a frame (ATLAS-333).
   * @param year - the year on screen
   * @returns nothing
   */
  shelveYear: (year: number) => void
  /**
   * Put a year set aside back on screen, when it was built under the settings and on the relief the map has now; the
   * year on screen must have been set aside first.
   * @param year - the year
   * @returns whether it came back; `false` when it must be built
   */
  restoreYear: (year: number) => boolean
  /**
   * Hand the fills their arrays laid in the worker (ATLAS-396), so building them lays nothing on this thread: taken by
   * the next build that reads the very same polities, grid, tints and relief.
   * @param key - what they were laid from
   * @param arrays - the fills' arrays
   * @returns nothing
   */
  primeFillArrays: (key: FillArraysKey, arrays: FillArrays) => void
  /**
   * Lay the year's fills as {@link MapLayers.rebuildFills} does, and hand back their layer when it was built from the
   * arrays the worker laid — the tiles in frame, to which the rest of the year's tiles will be added (ATLAS-638).
   * @returns the layer the rest is owed to; `null` when the fills were cut here, whole, or not built at all — the rest
   *   is then owed to nothing
   */
  layPrimedFills: () => FillLayer | null
  /**
   * Add the rest of a year's tiles to the layer its first tiles were laid in, wherever that layer is by now.
   * @param layer - the layer {@link MapLayers.layPrimedFills} handed back
   * @param arrays - the other tiles' fills
   * @returns `false` when the layer was freed meanwhile and nothing was added
   */
  addFills: (layer: FillLayer, arrays: FillArrays) => boolean
  /**
   * The relief's height at every grid node, one number a node — what the worker lays the fills on (ATLAS-396) — and the
   * relief they were read from, taken in the same step: fills laid on these heights are this relief's, and no other's,
   * whatever is rebuilt while the worker lays them (reviews QUAL-001, ARCH-001). A copy: the relief keeps its own.
   * @returns the heights and their relief; `null` before the relief is built
   */
  reliefHeights: () => ReliefHeights | null
  /**
   * Hand the tribe layer patches measured elsewhere — in the worker (ATLAS-333) — for the year the sources hold now,
   * so laying them measures nothing on this thread; kept under the settings they were measured with, so a setting
   * moved during the measure has them measured again.
   * @param grid - the relief's subdivision they were measured on
   * @param grid.segX - cells across
   * @param grid.segY - cells down
   * @param measured - one patch per tribe, and the settings they were measured with
   * @returns nothing
   */
  primeTribeCut: (grid: { segX: number; segY: number }, measured: MeasuredTribes) => void
  /**
   * Whether a year is set aside under the settings and on the relief the map has now.
   * @param year - the year
   * @returns whether {@link MapLayers.restoreYear} would bring it back
   */
  holdsYear: (year: number) => boolean
  /**
   * What a year's layers are built under now — the settings and the very relief and texture (`yearStamp`): a year
   * computed ahead under another one is not laid (ATLAS-396).
   * @returns the stamp
   */
  yearStamp: () => string
  /**
   * Free every year set aside but these — the maps either side of the one shown (the dev's video buffer, 2026-11-08).
   * @param years - the years to keep, if they are aside
   * @returns nothing
   */
  keepYears: (years: readonly number[]) => void
  /**
   * Free the year on screen, whatever of it is laid, its sources emptied — a map half laid in the background and failing
   * (review ARCH-004).
   * @returns nothing
   */
  discardYear: () => void
  /**
   * Free one year set aside, if it is: its layers are unfinished, it is built again when asked (ATLAS-638).
   * @param year - the year
   */
  forgetYear: (year: number) => void
  /**
   * Send a year set aside to the GPU unseen, so its first showing uploads nothing (ATLAS-396).
   * @param year - the year, aside
   * @returns nothing
   */
  uploadYear: (year: number) => void
  /** Remove every layer from the scene and free its GPU resources. */
  dispose: () => void
}

/**
 * How many years the shelf may hold, a ceiling: the window is three maps — the one shown, the one before, the one after
 * (the dev, 2026-11-08 evening: *"like a video player's buffer"*), trimmed by `keepYears` — and a map prepared in the
 * background is built while the one shown is aside too, three years aside for that instant.
 */
export const YEAR_SHELF_CAPACITY = 3

/**
 * The calls that rebuild geometry.
 * @param context - the layers and what they read
 * @returns that slice of the handle
 */
function layerRebuilders(
  context: LayerContext
): Pick<
  MapLayers,
  | 'rebuildRelief'
  | 'setTexture'
  | 'rebuildCoastline'
  | 'rebuildRhumb'
  | 'rebuildRivers'
  | 'rebuildBorders'
  | 'rebuildFills'
  | 'rebuildSurface'
  | 'rebuildRose'
  | 'rebuildFrame'
> {
  // Each call hands the shared context to its family's builder.
  return {
    rebuildRelief(): void {
      rebuildRelief(context)
    },
    setTexture(texture: DataTexture): void {
      setTexture(context, texture)
    },
    rebuildCoastline(): void {
      rebuildCoastline(context)
    },
    rebuildRhumb(): void {
      rebuildRhumb(context)
    },
    rebuildRivers(): void {
      rebuildRivers(context)
    },
    rebuildFills(): void {
      rebuildFills(context)
    },
    rebuildSurface(): void {
      rebuildSurface(context)
    },
    rebuildBorders(): void {
      rebuildBorders(context)
    },
    rebuildRose(): void {
      rebuildRose(context)
    },
    rebuildFrame(): void {
      rebuildFrame(context)
    },
  }
}

/**
 * The calls that only repaint — no geometry is touched, so they are free.
 * @param context - the layers and what they read
 * @returns that slice of the handle
 */
function layerSetters(
  context: LayerContext
): Pick<
  MapLayers,
  'setWireframe' | 'setCoastColor' | 'setRiverColor' | 'setRhumbColor' | 'setRoseOpacity'
> {
  const { handles } = context
  // Each setter writes to its live layer, and does nothing while that layer is not built yet.
  return {
    setWireframe(value: boolean): void {
      if (handles.relief) handles.relief.material.wireframe = value
    },
    setCoastColor(color: string): void {
      handles.coastline?.setColor(color)
    },
    setRiverColor(color: string): void {
      handles.rivers?.setColor(color)
    },
    setRhumbColor(color: string): void {
      handles.rhumb?.setColor(color)
    },
    setRoseOpacity(value: number): void {
      if (handles.compass) handles.compass.object.material.opacity = value
    },
  }
}

/** The viewport last told to the layers, `null` before the first. */
interface ViewportSize {
  /** Its width and height in CSS pixels. */
  size: { width: number; height: number } | null
}

/**
 * Fit a year just brought back to the page as it is now: its borders to the window's size, and its events pinned when
 * it was set aside before the contribution landed (`loadContent` pinned the year shown then).
 * @param context - the layers and what they read
 * @param viewport - the window's size, when known
 */
function refitRestored(context: LayerContext, viewport: ViewportSize): void {
  const { handles } = context
  const { size } = viewport
  if (size !== null) handles.borders?.setResolution(size.width, size.height)
  if (handles.events === null) rebuildEvents(context)
}

/**
 * The years set aside (ATLAS-333): the shelf, and the stamp of the settings and relief the map has now.
 * @param context - the layers and what they read
 * @param viewport - the viewport last told, for borders put back after a resize made while they were aside
 * @returns that slice of the handle, and the shelf's teardown
 */
function layerYears(
  context: LayerContext,
  viewport: ViewportSize
): Pick<
  MapLayers,
  | 'shelveYear'
  | 'restoreYear'
  | 'holdsYear'
  | 'yearStamp'
  | 'keepYears'
  | 'discardYear'
  | 'forgetYear'
  | 'uploadYear'
  | 'primeFillArrays'
  | 'primeTribeCut'
> & {
  disposeYears: () => void
} {
  const { scene, handles, dev, sources } = context
  const shelf = createYearShelf({ scene, sources, handles, capacity: YEAR_SHELF_CAPACITY })
  const objectIds = createObjectIds()
  const stamp = (): string =>
    yearStamp(dev, { relief: handles.relief, texture: handles.texture }, objectIds)
  return {
    shelveYear(year: number): void {
      shelf.shelve(year, stamp())
    },
    restoreYear(year: number): boolean {
      if (!shelf.restore(year, stamp())) return false
      refitRestored(context, viewport)
      return true
    },
    holdsYear: (year: number): boolean => shelf.holds(year, stamp()),
    yearStamp: stamp,
    keepYears: shelf.keepOnly,
    discardYear: shelf.discard,
    forgetYear: shelf.forget,
    uploadYear(year: number): void {
      context.uploadUnseen(shelf.objectsOf(year))
    },
    primeFillArrays(key, arrays): void {
      primeFillArrays(context, key, arrays)
    },
    primeTribeCut(grid, measured): void {
      primeTribeCut(context, grid, measured)
    },
    disposeYears: shelf.dispose,
  }
}

/**
 * Whether the map moves on its own at a zoom (ATLAS-304): the 3D icons come in with the cross-fade and sway and turn;
 * the flat drawings from afar stand still; the territory's banner animates while it stands.
 * @param handles - the layers
 * @param zoom - the camera's zoom in `[0, 1]`
 * @returns `true` while something animates
 */
export function layersAnimating(handles: LayerHandles, zoom: number): boolean {
  return (
    (handles.events !== null && iconCrossFade(zoom) > 0) || handles.banner?.object.visible === true
  )
}

/**
 * What the frame loop, the resize handler and teardown call.
 * @param context - the layers and what they read
 * @param viewport - where the viewport last told is kept
 * @param disposeYears - frees the years set aside
 * @returns that slice of the handle
 */
function layerLifecycle(
  context: LayerContext,
  viewport: ViewportSize,
  disposeYears: () => void
): Pick<
  MapLayers,
  'setResolution' | 'frame' | 'faceCamera' | 'dispose' | 'pickTarget' | 'ground' | 'pointTerritory'
> {
  const { scene, handles } = context
  return {
    setResolution(width: number, height: number): void {
      // Fat lines size their stroke in screen pixels, so the shader needs the new viewport or the width
      // distorts with the aspect ratio.
      viewport.size = { width, height }
      handles.rivers?.setResolution(width, height)
      handles.borders?.setResolution(width, height)
    },
    frame(zoom: number, pixelsPerUnit: number, seconds: number): void {
      // The relief's scale first, then the line work, then the event icons, all for this zoom.
      frameRelief(context, zoom)
      frameLineWork(context, zoom, pixelsPerUnit, seconds)
      handles.events?.setZoom(zoom, pixelsPerUnit)
      handles.banner?.setZoom(pixelsPerUnit)
    },
    faceCamera(camera: CameraPose, seconds: number): void {
      handles.events?.faceCamera(camera, seconds)
      handles.banner?.faceCamera(camera, seconds)
    },
    pickTarget(): Object3D | null {
      return handles.relief
    },
    ground(): Ground | null {
      return groundOfLayers(context)
    },
    pointTerritory(point: UvPoint | null): void {
      handles.banner?.point(point)
    },
    dispose(): void {
      // The years set aside first: off the scene already, held by the shelf alone.
      disposeYears()
      // Every layer taken off the scene and freed.
      disposeRelief(scene, handles.relief)
      for (const key of DRAWN_LAYERS) disposeHandle(scene, handles[key])
      // The textures last: they are held apart from their meshes, so no mesh disposal frees them.
      for (const key of TEXTURES) handles[key]?.dispose()
      // The blur method they were handed, with whatever it holds across its blurs.
      context.blurMethod.dispose()
    },
  }
}

/**
 * The relief's heights and the relief they are read from, in one step (ATLAS-396, reviews QUAL-001, ARCH-001).
 * @param context - the layers, whose handles hold the relief
 * @returns them; `null` before the relief is built
 */
function readReliefHeights(context: LayerContext): ReliefHeights | null {
  const relief = context.handles.relief
  return relief === null ? null : { relief, heights: reliefHeights(relief) }
}

/**
 * The relief as a ray walks it, as it stands this moment (ATLAS-611).
 * @param context - the layers and what they read
 * @returns the ground, or `null` before the relief and its grid are in
 */
function groundOfLayers(context: LayerContext): Ground | null {
  const relief = context.handles.relief
  const frame = context.sources.heightmap?.meta
  if (relief === null || frame === undefined) return null
  return groundOf({ relief, projection: context.projection, frame, worldWidth: WORLD_WIDTH })
}

/**
 * Build the territory's banner (ATLAS-611): it places itself on the overlay, the scene drawn over the map, and its
 * darkened ground on the map's scene — and takes both off when disposed.
 * @param context - the layers and what they read
 * @returns the banner's layer
 */
function addBanner(context: LayerContext): BannerLayer {
  return createBannerLayer({
    sources: context.sources,
    locale: context.locale,
    projection: context.projection,
    makeCanvas: context.makeCanvas,
    pixelRatio: context.pixelRatio,
    idle: context.idle,
    scenes: { overlay: context.overlay, map: context.scene },
  })
}

/**
 * Every handle empty, one per layer of the roles' table — so a layer added there is never left out here.
 * @returns the handles, each `null`
 */
function emptyHandles(): LayerHandles {
  return Object.fromEntries(
    Object.keys(LAYER_ROLES).map((key) => [key, null])
  ) as unknown as LayerHandles
}

/**
 * Build the map's overlays. Nothing is drawn until something is rebuilt.
 * @param deps - the scene to draw into, the live tunables and the loaded sources
 * @returns the layers
 */
export function createMapLayers(deps: MapLayersDeps): MapLayers {
  // The one context every builder shares: the deps, the projection, and every handle empty until built.
  const context: LayerContext = {
    ...deps,
    projection: createLayerProjection(deps.dev, deps.sources),
    handles: emptyHandles(),
    // Whole until a startup hides them to fade them in: a year changed later is drawn at once.
    reveal: { value: 1 },
    // The level of detail the zoom chooses, fading in time toward what it shows.
    detail: createDetailState(),
  }
  // The territory's banner, on the overlay from the start: it reads each year as it comes and prepares its models and
  // centres while the page is idle, so the first hover waits for nothing (ATLAS-611). Switched off, never built.
  context.handles.banner = deps.territoryBanners ? addBanner(context) : null
  // The viewport last told, and the years set aside, shared by the slices that read them.
  const viewport: ViewportSize = { size: null }
  const { disposeYears, ...years } = layerYears(context, viewport)
  // The seas' names are laid after their face loads: only the newest call lays them, never after the teardown.
  const seaNamesTurn = createLatestOnly()
  let disposed = false
  const lifecycle = layerLifecycle(context, viewport, disposeYears)
  // The handle, assembled from its slices over that same context.
  return {
    ...layerRebuilders(context),
    rebuildEvents(): void {
      rebuildEvents(context)
    },
    rebuildSeaNames(): void {
      const mine = seaNamesTurn.begin()
      laySeaNames(context, () => !disposed && mine())
    },
    setReveal(share: number): void {
      context.reveal.value = share
    },
    rebuildNames(): void {
      rebuildNames(context)
    },
    ...layerSetters(context),
    // A year's tiles in frame laid first, the others joining their layer when they come (ATLAS-638).
    layPrimedFills: () => (rebuildFills(context) === 'laid' ? context.handles.fills : null),
    addFills: addLaidFills,
    reliefHeights: () => readReliefHeights(context),
    isAnimating: (zoom) => layersAnimating(context.handles, zoom),
    ...years,
    ...lifecycle,
    dispose(): void {
      disposed = true
      lifecycle.dispose()
    },
  }
}
