/**
 * The composition root: create, inject, connect, tear down. Nothing else.
 *
 * It held 567 lines of the map's own logic until 2026-09-17, which is how this codebase learned that
 * layer boundaries police *where* code lives and nothing polices *this* — anything needing two
 * collaborators at once landed here without ever breaking an import rule (ARCH-012). What is left is
 * wiring, and the rule is that it stays that way: if a line here takes data and returns data, it belongs
 * in a module that can be exercised with a literal.
 */

import {
  LOADING_PICTURES_ID,
  LOADING_SHELL_ID,
} from '@europe-historical-atlas/core/data/interstitial'
import { createTranslator } from '@europe-historical-atlas/core/i18n/catalogue'
import { pickLocale } from '@europe-historical-atlas/core/i18n/locale'
import { createLocaleStore } from '@europe-historical-atlas/core/i18n/localeStore'
import ComputeWorker from '@europe-historical-atlas/core/pipeline/computeWorker?worker'
import { IMAGE_TIERS, tierSize } from '@europe-historical-atlas/core/pipeline/imageTiles'
import { createAtlasStore, interfaceSideOf } from '@europe-historical-atlas/ui/state/atlasStore'

import reliefMeta from '../public/heightmaps/europe-dem-z6-1920.json'

import { addressMessage, followAddress, openAddress } from './app/addressWiring'
import { startFrameLoop } from './app/frameLoop'
import { createMapInteraction } from './app/mapInteraction'
import { createMapUi } from './app/mapUi'
import { pageAfterPaint } from './app/pageAfterPaint'
import { pageIdle } from './app/pageIdle'
import { previewIcons } from './app/preview'
import { createQuietTime } from './app/quietTime'
import { createRedraw, redrawWhenDrawn, redrawingLayers } from './app/redraw'
import { storeProgress } from './app/storeProgress'
import { attachTerritoryPointer } from './app/territoryPointer'
import { type TileNotices, tileFailuresOver } from './app/tileFailures'
import { createViewport } from './app/viewport'
import { bridgeYear } from './app/yearBridge'
import { panelDepsFor } from './devPanel/devPanelCallbacks'
import { NO_DEV_TOOLS, mountDevTools } from './devPanel/devTools'
import { ATLAS_MESSAGES } from './i18n'
import { fetchAuthoredYears, imageTilesSource, preparedYearsSource } from './loading/assets'
import { readPagePictures } from './loading/loadingPictures'
import { createMapBuffer } from './loading/mapBuffer'
import { createMapPipeline } from './loading/mapPipeline'
// Vite resolves `?worker` into a constructor for the bundled worker module. It is the one
// bundler-specific line in the compute, and it lives here on purpose: the client that talks to the
// worker takes it as an injected `spawn`, so nothing below the composition root depends on Vite.
import { createGroundPicker } from './picking/groundPicker'
import { createSurfacePicker } from './picking/surfacePicker'
import { NAME_BOARD_FONTS } from './scene/banner/nameBoard'
import { createStandardBlur as standardBlur } from './scene/blur/standardBlur'
import { canvasLabelDrawer } from './scene/cities/cityLabel'
import { canvasSeaLabelDrawer } from './scene/decor/seas/seaLabel'
import { YEAR_SHELF_CAPACITY, createMapLayers } from './scene/layers/mapLayers'
import { MAX_CAPACITY, createTileStore } from './scene/political/imageTiles/tileCache'
import { focalPx } from './scene/political/imageTiles/tileFrame'
import { NAME_FACE_URL } from './scene/political/names/nameFace'
import { meshVertexGrid, planeExtent, reliefSegments } from './scene/relief/reliefMesh'
import { WORLD_WIDTH } from './scene/world'
import { createMapSources } from './sources/mapSources'
import { createDevState } from './tunables/devState'
import { mountInterface } from './ui/mountInterface'
import '@europe-historical-atlas/ui/styles/sheets'

import type { MapUi } from './app/mapUi'
import type { QuietMap, QuietTime } from './app/quietTime'
import type { MapControls } from './controls/mapControls'
import type { DevTools } from './devPanel/devTools'
import type { AtlasMessageKey } from './i18n'
import type { MapBuffer } from './loading/mapBuffer'
import type { TileUpload } from './scene/political/imageTiles/tileCache'
import type { GroundView } from './scene/political/imageTiles/tileFrame'
import type { MapSources } from './sources/mapSources'
import type { DevState } from './tunables/devState'
import type { MountedInterface } from './ui/mountInterface'
import type { Translate } from '@europe-historical-atlas/core/i18n/catalogue'
import type { Locale } from '@europe-historical-atlas/core/i18n/locale'
import type { LocaleStore } from '@europe-historical-atlas/core/i18n/localeStore'
import type { AtlasStore } from '@europe-historical-atlas/ui/state/atlasStore'
import type { Camera, PerspectiveCamera } from 'three'

/**
 * Whether the territory's banner rises under the pointer (ATLAS-611) — **the switch, a trial the dev may keep or not**
 * (2026-12-01: *"rends-la activable, désactivable … ne pas effacer le code"*). `false`: the banner's layer is not
 * built, its faces not loaded, the pointer not listened to; the code stays whole. On, it rises from the level of
 * detail that raises it (`scene/detail/detailLevels`, `banner`).
 */
const TERRITORY_BANNERS = true

/**
 * The farthest tier's tiles of one map on the relief's grid — a map's net, never let go while it is kept — counted from
 * the relief's own description, by the bake's own rule (`tierSize`): the frame decides, never a count written by hand
 * (the dev, 2026-12-17). 4 × 4 on the frame cut that day (21 before).
 */
const FARTHEST_TILES = ((): number => {
  const tier = IMAGE_TIERS[0]
  if (tier === undefined) throw new Error('[atlas] image tiles: the pyramid has no tier')
  const { tilesX, tilesY } = tierSize(tier, meshVertexGrid(reliefMeta, reliefSegments(reliefMeta)))
  return tilesX * tilesY
})()

/**
 * The most tiles of a map in frame at once, past its farthest tier's (`imageTiles/tileFrame`, `wantedTiles`): each tile at
 * the tier its distance calls for, a tile's pixel no bigger than the screen's, wants ~30 to ~60 on a laptop's screen
 * from the closest stops and ~80 on a taller one (measured on 1400, 2026-12-15) — 80, and a view that would want more
 * takes its far side coarser. The 40 before counted the footprint's rectangle at one tier: a tilted view wanted up to
 * 240, and the tiles past the room stayed at the farthest tier, by patches (seen by the dev, 2026-12-15).
 */
const FRAME_TILES = 80

/**
 * What the image tiles' store must hold at least (review ARCH-001): the net of every map kept ready — the one shown,
 * those set aside, one being prepared — and the tiles in frame: 5 × 16 + 80 = 160 on the frame of 2026-12-17.
 */
const TILES_NEEDED = (YEAR_SHELF_CAPACITY + 2) * FARTHEST_TILES + FRAME_TILES

/**
 * How many image tiles the GPU holds, for every map at once (`scene/political/imageTiles/tileCache`): as many as a
 * page's byte tells apart (ATLAS-640), so what {@link TILES_NEEDED} leaves — and the tiles of the map shown out of frame
 * — takes the dates kept ready's tiles in frame, the nearest first. A tile is 1 MB on the GPU, none in the page:
 * ~255 MB, whatever the number of maps.
 */
const TILE_CAPACITY = MAX_CAPACITY

/** Pixels along an image tile's side — the build's (`core/pipeline/imageTiles`, `IMAGE_TIERS`). */
const TILE_PX = 512

/**
 * The live tunables, the mesh's finesse and the camera's bounds set from the relief's frame — never a count written by
 * hand (the dev, 2026-12-17: everything recomputed from the north-west and south-east corners).
 * @returns the tunables
 */
function devStateOverRelief(): DevState {
  const dev = createDevState()
  dev.relief.segments = reliefSegments(reliefMeta)
  Object.assign(dev.extent, planeExtent(reliefMeta, WORLD_WIDTH))
  return dev
}

/**
 * The image tiles' store every map shares.
 * @param upload - how a tile is sent to the GPU
 * @returns the store
 * @throws when the nets of the maps kept ready and the tiles in frame do not fit in it — a setting's defect, said at
 *   once, or a map would lose its countries
 */
function tileStoreOver(upload: TileUpload): ReturnType<typeof createTileStore> {
  if (TILES_NEEDED > TILE_CAPACITY)
    throw new Error(
      `[atlas] image tiles: ${String(TILES_NEEDED)} needed, the store holds ${String(TILE_CAPACITY)}`
    )
  return createTileStore({ tilePx: TILE_PX, capacity: TILE_CAPACITY, upload })
}

/**
 * The page's canvas the map is drawn on.
 * @returns it
 * @throws when the page has none — `index.html` declares it, so a miss is a broken page
 */
function sceneCanvas(): HTMLCanvasElement {
  const canvas = document.querySelector<HTMLCanvasElement>('#scene')
  if (!canvas) throw new Error('Canvas #scene not found in index.html')
  return canvas
}

/**
 * Where the camera looks on the ground, where it stands and how it projects — the image tiles are chosen from it.
 * @param scenes - the navigation, asked the footprint, and the camera
 * @param scenes.controls - the navigation
 * @param scenes.camera - the camera, at its rendered pose
 * @returns the view
 */
function groundViewOf(scenes: {
  controls: Pick<MapControls, 'getFootprint'>
  camera: PerspectiveCamera
}): GroundView {
  const { position } = scenes.camera
  return {
    footprint: scenes.controls.getFootprint(),
    eye: [position.x, position.y, position.z],
    focalPx: focalPx(window.innerHeight, scenes.camera.getEffectiveFOV()),
  }
}

/**
 * The map's layers, with the standard blur and the cities' names drawn in the countries' names' face — made once here,
 * so the face loads once, at the first name — and the years' image tiles fetched from the site as the camera looks.
 * @param scenes - the scene every layer is added to, the overlay drawn over it, and the navigation, asked where the
 *   camera looks
 * @param dev - the live tunables
 * @param sources - what has been loaded so far
 * @param uploadUnseen - the viewport's way to send a map set aside to the GPU unseen (ATLAS-396)
 * @param page - the reader's language, what is told of every change to the layers (ATLAS-304), and the interface
 * @param page.locale - the reader's language, the seas' names written in it
 * @param page.invalidate - told of every change to the layers, so the map is drawn
 * @param page.ui - told when a year's tiles are given up, and when a year's layer is built anew
 * @returns the layers
 */
function createLayers(
  scenes: Pick<Parameters<typeof createMapLayers>[0], 'scene' | 'overlay'> & {
    controls: Pick<MapControls, 'getFootprint'>
    camera: PerspectiveCamera
    uploadTile: TileUpload
  },
  dev: Parameters<typeof createMapLayers>[0]['dev'],
  sources: Parameters<typeof createMapLayers>[0]['sources'],
  uploadUnseen: Parameters<typeof createMapLayers>[0]['uploadUnseen'],
  page: { locale: Locale; invalidate: () => void; ui: TileNotices }
): ReturnType<typeof createMapLayers> {
  const { locale, invalidate, ui } = page
  const cityLabels = redrawWhenDrawn(canvasLabelDrawer(NAME_FACE_URL), invalidate)
  const seaLabels = redrawWhenDrawn(canvasSeaLabelDrawer(NAME_FACE_URL), invalidate)
  const tiles = imageTilesSource()
  // The map is drawn when something changes, not at every refresh (ATLAS-304): every change to the layers, every name
  // drawn once its face is ready, and every image tile placed, tells it.
  const layers = createMapLayers({
    scene: scenes.scene,
    overlay: scenes.overlay,
    dev,
    sources,
    blurMethod: standardBlur(),
    cityLabels,
    seaLabels,
    makeCanvas: () => document.createElement('canvas'),
    pixelRatio: () => window.devicePixelRatio,
    idle: pageIdle(window, 0),
    locale,
    previewIcons: previewIcons(window.location.search),
    territoryBanners: TERRITORY_BANNERS,
    uploadUnseen,
    imageTiles: {
      store: tileStoreOver(scenes.uploadTile),
      load: tiles.tile,
      landed: invalidate,
      giveUp: ui.reportTileFailure,
      renewed: ui.forget,
      now: () => performance.now(),
      frameTiles: FRAME_TILES,
    },
    groundView: () => groundViewOf(scenes),
  })
  return redrawingLayers(layers, invalidate)
}

/**
 * Raise the territory's banner where the pointer rests (ATLAS-611), its name's faces asked for now so the first banner
 * is written in them — or nothing at all while its switch is off.
 * @param switchedOn - the switch, {@link TERRITORY_BANNERS}
 * @param on - where the pointer is read and what it tells
 * @param on.canvas - the map's canvas, whose pointer is read
 * @param on.camera - the camera the map is seen through
 * @param on.layers - the map's layers: the ground, and the banner told where the pointer rests
 * @returns a function that stops listening — one with nothing to stop while the switch is off
 */
function raiseBanners(
  switchedOn: boolean,
  {
    canvas,
    camera,
    layers,
  }: {
    canvas: HTMLCanvasElement
    camera: Camera
    layers: Pick<ReturnType<typeof createMapLayers>, 'ground' | 'pointTerritory'>
  }
): () => void {
  if (!switchedOn) return (): void => undefined
  // A declared degraded mode, said in the console only (the dev, 2026-12-01): the name stays legible in the page's serif.
  Promise.all(NAME_BOARD_FONTS.map((font) => document.fonts.load(font))).catch((error: unknown) => {
    console.warn(
      '[Atlas] the banner’s faces did not load; its names are written in the page’s serif',
      error
    )
  })
  return attachTerritoryPointer({
    element: canvas,
    pick: createGroundPicker({ camera, ground: layers.ground }),
    point: layers.pointTerritory,
  })
}

/**
 * The maps kept ready around the one shown — the dev's video buffer (ATLAS-333) — over the pipeline and the page's waits.
 * @param pipeline - what prepares a map aside and frees the others
 * @param quiet - the page's waits
 * @param years - the years having a map
 * @returns the buffer
 */
function bufferOver(
  pipeline: ReturnType<typeof createMapPipeline>,
  quiet: QuietTime,
  years: readonly number[]
): MapBuffer {
  return createMapBuffer({
    years,
    prepare: (year, isCurrent) => pipeline.prepareAside(year, isCurrent, quiet.whenQuiet),
    compute: (year) => {
      pipeline.computeAhead(year)
    },
    keepOnly: (kept) => {
      pipeline.keepYears(kept)
    },
    sleep: quiet.sleep,
  })
}

/**
 * The maps kept ready, following the year shown in the atlas's store.
 * @param store - the atlas's store
 * @param buffer - the maps kept ready
 * @returns the unsubscription
 */
function bufferFollows(store: AtlasStore, buffer: MapBuffer): () => void {
  return store.subscribe(
    (state) => state.shownYear,
    (shown) => {
      if (shown !== null) buffer.shown(shown)
    },
    { fireImmediately: true }
  )
}

/**
 * The map's side of the year: a year asked in the store set in the tunables and the dev panel, then drawn.
 * @param deps - the store, the tunables, the panel, the pipeline and the sources
 * @param deps.store - the atlas's store
 * @param deps.dev - the live tunables, whose political year the drawing reads
 * @param deps.tools - the developer's tools, whose year slider follows
 * @param deps.pipeline - what draws the year, and gives a drawing up
 * @param deps.sources - the map's sources, whose year drawn settles the request
 * @returns the unsubscription
 */
function bridgeOver(deps: {
  store: AtlasStore
  dev: ReturnType<typeof createDevState>
  tools: Pick<DevTools, 'refresh'>
  pipeline: Pick<ReturnType<typeof createMapPipeline>, 'rebuildPolitical' | 'cancelPolitical'>
  sources: Pick<MapSources, 'askedYear'>
}): () => void {
  return bridgeYear({
    store: deps.store,
    setYear: (year) => {
      deps.dev.political.year = year
      deps.tools.refresh()
    },
    draw: () => deps.pipeline.rebuildPolitical(),
    cancel: () => {
      deps.pipeline.cancelPolitical()
    },
    // The year drawn, not the one asked: a change overtaken or failing leaves the map where it is (review ARCH-007).
    drawnYear: () => deps.sources.askedYear,
  })
}

/**
 * Start the map, then tell the atlas's store the years it has and the year it laid first — the interface's century
 * selector shows from then on, so it never overtakes the startup. The year goes through the store (ATLAS-392): the
 * selector and the dev panel's slider request it there, the bridge has the map draw it, the maps kept ready follow the year shown. The bridge listens from
 * the first moment, so the dev panel's slider — mounted before — may request a year during the startup, as it always
 * could: once the relief is loaded the map's political gate lets the newest drawing win; before, the drawing does
 * nothing and the request settles on the year drawn at that moment, which the startup then replaces (review QUAL-002,
 * second pass). A failure of either is not caught here: it reaches the error net like any unexpected one.
 * @param deps - the store, the tunables, the pipeline, the panel's redraw and the teardown flag
 * @param deps.store - the atlas's store, where the year is asked and shown
 * @param deps.dev - the live tunables, whose political year the map's drawing reads
 * @param deps.pipeline - what starts the map and redraws a year
 * @param deps.tools - the developer's tools, whose panel is redrawn so its year slider follows
 * @param deps.isDisposed - whether the map was torn down meanwhile
 * @param deps.sources - the map's sources, whose year drawn the store is told
 * @param deps.view - the viewport
 * @param deps.view.canvas - the map's canvas, where a press holds the maps' laying off (ATLAS-396)
 * @param deps.translate - the map's texts, a problem of the address said in them
 * @returns its teardown, safe before the map has started
 */
function startMap(deps: {
  store: AtlasStore
  dev: ReturnType<typeof createDevState>
  pipeline: ReturnType<typeof createMapPipeline>
  tools: Pick<DevTools, 'refresh'>
  isDisposed: () => boolean
  sources: Pick<MapSources, 'askedYear'>
  view: { canvas: QuietMap }
  translate: Translate<AtlasMessageKey>
}): { dispose: () => void } {
  const { store } = deps
  const address = addressOver(deps)
  const stops: (() => void)[] = [bridgeOver(deps), address.stop]
  let buffer: MapBuffer | null = null
  const quiet = createQuietTime(window, deps.view.canvas, () => performance.now())
  void deps.pipeline
    .start(address.opening)
    // A manifest that failed was told by the startup, the loading screen kept over it (`yearRegistry`): told once, not
    // a second time by the error net.
    .then(() => address.years.catch(() => null))
    .then((years) => {
      if (deps.isDisposed() || years === null) return
      const ready = bufferOver(deps.pipeline, quiet, years)
      buffer = ready
      stops.push(bufferFollows(store, ready))
      store.getState().started(years, deps.sources.askedYear)
    })
  return {
    dispose(): void {
      for (const stop of stops) stop()
      buffer?.dispose()
      quiet.dispose()
    },
  }
}

/**
 * The map's address (ATLAS-618): its year read once the manifest is, and kept on the year shown from then on.
 * @param deps - the store, the texts a problem is said in, the tunables and their panel
 * @param deps.store - the atlas's store, whose year shown the address follows
 * @param deps.translate - the map's texts, a problem of the address said in them
 * @param deps.dev - the live tunables, whose year is the one opened
 * @param deps.tools - the developer's tools, whose year slider follows
 * @returns the manifest's years, the year opened, and the keeper's stop
 */
function addressOver(deps: {
  store: AtlasStore
  translate: Translate<AtlasMessageKey>
  dev: ReturnType<typeof createDevState>
  tools: Pick<DevTools, 'refresh'>
}): { years: Promise<number[]>; opening: Promise<number>; stop: () => void } {
  const years = fetchAuthoredYears()
  const opening = openAddress(window, {
    base: import.meta.env.BASE_URL,
    tell: (problem) => {
      deps.store.getState().say(addressMessage(problem, deps.translate))
    },
    years,
    setYear: (year) => {
      deps.dev.political.year = year
      deps.tools.refresh()
    },
  })
  return {
    years,
    opening,
    stop: followAddress(window, import.meta.env.BASE_URL, deps.store),
  }
}

/**
 * The page's pipeline: the map's collaborators, with what only the page gives — its worker, its frame, and the year
 * the build settled.
 * @param deps - the map's collaborators
 * @returns the pipeline
 */
function pagePipeline(
  deps: Omit<Parameters<typeof createMapPipeline>[0], 'spawn' | 'afterPaint' | 'assets'>
): ReturnType<typeof createMapPipeline> {
  return createMapPipeline({
    ...deps,
    spawn: () => new ComputeWorker(),
    afterPaint: pageAfterPaint,
    // The year settled and its tribes measured by the build: read, never computed (ATLAS-638).
    assets: { readyYear: preparedYearsSource() },
  })
}

/**
 * The settings' panel and the frame counter, under `pnpm dev` only (ATLAS-317). Written as the condition itself, so the
 * build turns it to `false` and leaves the panel, lil-gui and the counter out of the deployed bundle.
 * @param deps - what the panel drives, and the atlas's store its year slider asks in
 * @returns the tools, or none on the built site
 */
function devToolsFor(
  deps: Omit<Parameters<typeof panelDepsFor>[0], 'requestYear'> & { store: AtlasStore }
): DevTools {
  const { store, ...drives } = deps
  return import.meta.env.DEV
    ? mountDevTools(
        panelDepsFor({
          ...drives,
          requestYear: (year) => {
            store.getState().requestYear(year)
          },
        }),
        document.body,
        window
      )
    : NO_DEV_TOOLS
}

/**
 * What the reader sees before the map and around it (ATLAS-523): the interface first — its loading screen is the
 * reader's first sight, before a byte of the map arrives, taking over the one the page drew —, this visit's pictures, drawn
 * by the page, and the notices and the
 * progress the map's drawing reports to.
 * @param deps - the store, the interface's language, the map's texts, and how to know the app is gone
 * @param deps.store - the atlas's store
 * @param deps.locale - the interface's language
 * @param deps.translate - the map's texts
 * @param deps.isDisposed - whether the app has been torn down
 * @returns the mounted interface and the map's interface, which also lets a renewed year's held tile failure go
 */
function openScreens(deps: {
  store: AtlasStore
  locale: LocaleStore
  translate: Translate<AtlasMessageKey>
  isDisposed: () => boolean
}): { face: MountedInterface; ui: MapUi & TileNotices } {
  const { store } = deps
  // The pictures the page drew before this script arrived, the first already asked for (`bake/loadingShell.tsx`).
  const page = readPagePictures(document.getElementById(LOADING_PICTURES_ID))
  store.getState().picturesDrawn(page.pictures, page.first)
  const face = mountInterface(document.body, {
    side: interfaceSideOf(store),
    locale: deps.locale,
    shell: document.getElementById(LOADING_SHELL_ID),
  })
  const shown = createMapUi({
    host: document.body,
    isDisposed: deps.isDisposed,
    translate: deps.translate,
    progress: storeProgress(store),
    opened: () => {
      store.getState().opened()
    },
  })
  // A year's tiles given up are told when that year is the map shown, never over another (Copilot's review of PR #5).
  const failures = tileFailuresOver(store, shown)
  const ui: MapUi & TileNotices = {
    ...shown,
    reportTileFailure: failures.giveUp,
    forget: failures.forget,
    dispose: () => {
      failures.dispose()
      shown.dispose()
    },
  }
  return { face, ui }
}

/**
 * Assemble the map and start it.
 * @returns the teardown, which frees every GPU resource and stops the worker
 */
function bootstrap(): () => void {
  const canvas = sceneCanvas()

  // Read through a call, not the binding: across an `await`, control-flow analysis still believes the
  // flag it narrowed cannot have changed — which is precisely what teardown does, and would turn every
  // guard downstream into dead code the compiler is happy to prove.
  let disposed = false
  const isDisposed = (): boolean => disposed

  const dev = devStateOverRelief()
  // The state the map and the interface share (ATLAS-392), made here and handed to both.
  const store = createAtlasStore()
  const sources = createMapSources()
  const view = createViewport(canvas, dev)
  // The browser's language when it is French, English otherwise (the dev, 2026-10-21); the page says
  // which, so a screen reader pronounces it right.
  const locale = pickLocale(navigator.languages)
  // The interface follows this store; the map's texts and the page's `lang` are made once, from `locale` (review
  // ARCH-003 of ATLAS-522, `rules/known-issues/atlas.md`).
  const localeStore = createLocaleStore(locale)
  document.documentElement.lang = locale
  const translate = createTranslator(ATLAS_MESSAGES, locale)
  const { face, ui } = openScreens({ store, locale: localeStore, translate, isDisposed })
  const redraw = createRedraw(window, () => performance.now() / 1000)
  const layers = createLayers(view, dev, sources, view.uploadUnseen, {
    locale,
    invalidate: redraw.invalidate,
    ui,
  })
  const pipeline = pagePipeline({ dev, sources, layers, ui, translate, locale, isDisposed })
  const interaction = createMapInteraction({
    element: canvas,
    picker: createSurfacePicker({ camera: view.camera, target: layers.pickTarget }),
    controls: view.controls,
  })
  const stopPointer = raiseBanners(TERRITORY_BANNERS, { canvas, camera: view.camera, layers })
  const tools = devToolsFor({ dev, layers, pipeline, view, store })

  const onResize = (): void => {
    view.resize()
    layers.setResolution(window.innerWidth, window.innerHeight)
  }
  window.addEventListener('resize', onResize)

  const map = startMap({ store, dev, pipeline, tools, isDisposed, sources, view, translate })
  const stopLoop = startFrameLoop(view, layers, tools.stats, redraw)

  return (): void => {
    disposed = true // stop any in-flight load from building onto a dead scene
    stopLoop()
    redraw.dispose()
    window.removeEventListener('resize', onResize)
    // The worker first: it is the only part of this that outlives the page's own teardown if left
    // alone, and a bake in flight has nothing left to hand its pixels to.
    pipeline.dispose()
    interaction.dispose()
    stopPointer()
    tools.dispose()
    map.dispose()
    face.dispose()
    ui.dispose()
    layers.dispose()
    view.dispose() // persists the viewpoint before it takes the camera apart
  }
}

/** The running atlas's teardown, once it has started. */
let dispose: (() => void) | null = null
/** Whether this instance was torn down — by a hot reload — before it started. */
let tornDown = false

// The page paints its loading screen first (ATLAS-523, the dev, 2026-12-03: « ça devrait apparaître directement »):
// starting the atlas holds the page's only thread for about a second, and nothing is painted meanwhile — the screen
// would wait behind it. The page's paint wait, then the atlas; at once in a hidden tab, which paints nothing (review
// ARCH-101: a frame never comes there, and a tab opened in the background would not start).
void pageAfterPaint().then(() => {
  if (tornDown) return
  dispose = bootstrap()
})

// Vite HMR: tear the old instance down (which persists the viewpoint) then let the module re-run and
// restore it — no full reload, no camera transition. One torn down before it started is only cancelled.
if (import.meta.hot) {
  import.meta.hot.dispose(() => {
    tornDown = true
    dispose?.()
  })
  import.meta.hot.accept()
}
