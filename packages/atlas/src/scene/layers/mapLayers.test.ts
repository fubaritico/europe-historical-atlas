// @vitest-environment jsdom
import {
  Color,
  DataTexture,
  InstancedMesh,
  Light,
  Matrix4,
  Quaternion,
  Scene,
  Sprite,
  Vector3,
  WebGLRenderTarget,
} from 'three'
import { LineMaterial } from 'three/addons/lines/LineMaterial.js'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { createHeightmap } from '@europe-historical-atlas/core/data/heightmap'
import { createElevationLandMask } from '@europe-historical-atlas/core/data/landMask'
import { TRIBE_FEATHER } from '@europe-historical-atlas/core/editor/tribeFeather'
import * as patchModule from '@europe-historical-atlas/core/pipeline/tribePatches'

import { createMapSources, refreshReliefSource } from '../../sources/mapSources'
import { createDevState } from '../../tunables/devState'
import { createSeparateImagesBlur } from '../blur/separateImages'
import { createSharedImagesBlur } from '../blur/sharedImages'
import { CITY_RENDER_ORDER, CITY_UNDER_NAMES_ORDER } from '../cities/cityMarkers'
import { DEPTH_BIAS_UNIFORM } from '../depthBias'
import { DETAIL_FADE_SECONDS } from '../detail/detailView'
import { DRAPED_DEPTH_BIAS } from '../lines/lineLayer'
import { TIER_STOPS } from '../political/fills/mapFillLayer'
import { HATCH_RENDER_ORDER } from '../political/hatches/hatchLayer'
import { IMAGE_TILE_TIERS } from '../political/imageTiles/imageTileShader'
import {
  STAND_IN_TILE,
  standInTiles,
  tilesMeta,
} from '../political/imageTiles/testing/tileStandIns'
import { TileLoadError } from '../political/imageTiles/tileFetcher'
import { FILL_RENDER_ORDER } from '../political/tintOnRelief'
import { tribeCutSettings } from '../political/tribes/mapTribeLayer'
import { TRIBE_RENDER_ORDER } from '../political/tribes/tribeLayer'
import { MAP_TITLE_OBJECT } from '../sheet/mapTitle'
import { PAPER_SHEET_RENDER_ORDER } from '../sheet/paperSheet'
import { compileHook } from '../testing/compileHook'

import { createLayerProjection } from './layerProjection'
import { createMapLayers, layersAnimating } from './mapLayers'

import type { LayerHandles } from './layerContext'
import type { MapSources } from '../../sources/mapSources'
import type { BlurMethod } from '../blur/blurMethod'
import type { DrawCityLabel } from '../cities/cityLabel'
import type { PreviewIcon } from '../events/previewIcons'
import type { StandInTiles } from '../political/imageTiles/testing/tileStandIns'
import type { ContentCity, ContentEvent } from '@europe-historical-atlas/core/data/contentFormat'
import type { HeightmapMeta } from '@europe-historical-atlas/core/data/heightmap'
import type { RegionBorders } from '@europe-historical-atlas/core/data/regionBorders'
import type { RegionSet } from '@europe-historical-atlas/core/data/regionSource'
import type { Material, Mesh, MeshLambertMaterial, Object3D } from 'three'
import type { BufferAttribute, BufferGeometry } from 'three'
import type { LineSegments2 } from 'three/addons/lines/LineSegments2.js'

// The vellum's bake stands in as a blank sheet of the right size: these tests check how the layers are laid,
// replaced and freed, not the paper's fibre — `core`'s own suite does. Baked for real, every frame rebuild costs a
// 1024 × 1024 pass, which coverage's instrumentation slows past the CI's five-second budget.
vi.mock('@europe-historical-atlas/core/pipeline/sheetCompose', () => ({
  composeSheetRgba: (size: number): Uint8Array => new Uint8Array(size * size * 4),
}))

const META: HeightmapMeta = {
  width: 8,
  height: 8,
  zoom: 5,
  bbox: { west: -10, south: 35, east: 10, north: 60 },
  min: 0,
  max: 1000,
  encoding: 'int16-le-metres',
}

/** A relief with a patch of land in the middle, so the coastline has a contour to trace. */
const DEM = createHeightmap(
  META,
  Int16Array.from({ length: 64 }, (_, i) => {
    const x = i % 8
    const y = (i - x) / 8
    return x > 1 && x < 6 && y > 1 && y < 6 ? 400 : -20
  })
)

const BORDERS: RegionBorders = {
  between: [
    {
      pair: [0, 1],
      lines: [
        [
          { u: 0.2, v: 0.5 },
          { u: 0.8, v: 0.5 },
        ],
      ],
    },
  ],
  frontier: [],
}

const REGIONS = {
  year: 1500,
  regions: [
    { name: 'A', subjectTo: null },
    { name: 'B', subjectTo: null },
  ],
} as unknown as RegionSet

/** An authored year of one square territory in the middle of the map. */
const AUTHORED = {
  year: 1100,
  regions: [
    {
      name: 'A',
      subjectTo: null,
      partOf: null,
      rings: [
        [
          { u: 0.3, v: 0.3 },
          { u: 0.7, v: 0.3 },
          { u: 0.7, v: 0.7 },
          { u: 0.3, v: 0.7 },
        ],
      ],
    },
  ],
  // A registry with no vassal: no fill wears the band (ATLAS-398).
  authored: {
    bbox: { west: -10, south: 35, east: 10, north: 60 },
    year: { registry: { territories: [] } },
  },
} as unknown as RegionSet

/** A city's name drawn at once, 40 × 18 CSS pixels, the point 8 pixels left of it — no face, no canvas to wait for. */
const NAME_STUB = vi.fn<DrawCityLabel>(() =>
  Promise.resolve({ canvas: document.createElement('canvas'), width: 40, height: 18, anchorX: -8 })
)

/**
 * Ankara on the map of 1100, with or without the name it bore then (CMS-495).
 * @param id - the sheet's id
 * @param periodName - its name of the time, or `null`
 * @returns the city
 */
function ankara(id: string, periodName: ContentCity['periodName']): ContentCity {
  return {
    id,
    place: {
      id: `p-${id}`,
      name: { fr: 'Ankara', en: null },
      lon: 0,
      lat: 48,
      wikidata: null,
      existsFrom: null,
      existsTo: null,
    },
    periodName,
    date: BATTLE.date,
    importance: 'capital',
    reasons: [],
    testimonies: [],
    holder: null,
    person: null,
    communities: [],
    chain: null,
    showInAtlas: true,
  }
}

/** Where the camera looks in these tests: the middle of the map. */
const FOOTPRINT = { minX: -1, maxX: 1, minZ: -1, maxZ: 1 }

/**
 * A scene with layers over a fully loaded set of sources.
 * @param loaded - whether the sources are loaded
 * @param blurMethod - how the blurs are drawn; the standard unless a test says otherwise
 * @param preview - the dev's preview icons
 * @param territoryBanners - the banner's switch, off unless a test says otherwise: on, its hidden soiled ground stands in
 * the scene from the start, and the scene's children the other tests count would include it
 * @returns the scene, the overlay, the sources, the tunables and the layers
 */
function build(
  loaded = true,
  blurMethod: BlurMethod = createSeparateImagesBlur(),
  preview: readonly PreviewIcon[] = [],
  territoryBanners = false
): {
  scene: Scene
  overlay: Scene
  sources: MapSources
  dev: ReturnType<typeof createDevState>
  layers: ReturnType<typeof createMapLayers>
  uploadUnseen: ReturnType<typeof vi.fn>
  tiles: StandInTiles
} {
  const scene = new Scene()
  const overlay = new Scene()
  const dev = createDevState()
  const uploadUnseen = vi.fn()
  // The production default builds the relief at the DEM's 1280 segments: 1.4 s a test here, past the
  // 5 s timeout on the CI's runners. Nothing in this suite depends on the mesh being that fine.
  dev.relief.segments = 16
  const sources = createMapSources()
  if (loaded) {
    sources.heightmap = DEM
    sources.landMask = createElevationLandMask(DEM, 0)
    sources.regionSet = REGIONS
    // One region, wearing no vassals' band — what the settling gives an authored year of one sovereign (ATLAS-398).
    sources.bandDepths = [0]
    sources.derivedBorders = BORDERS
    // Its image tiles' description: an authored year's fills are laid from it.
    sources.imageTiles = tilesMeta('the year')
    refreshReliefSource(sources, dev.relief, dev.texture.seaLevel)
  }
  const tiles = standInTiles()
  return {
    scene,
    overlay,
    sources,
    dev,
    layers: createMapLayers({
      scene,
      dev,
      sources,
      blurMethod,
      cityLabels: NAME_STUB,
      seaLabels: () => Promise.resolve({ canvas: document.createElement('canvas'), aspect: 4 }),
      makeCanvas: () => document.createElement('canvas'),
      pixelRatio: () => 2,
      idle: () => undefined,
      territoryBanners,
      overlay,
      previewIcons: preview,
      locale: 'en',
      uploadUnseen,
      imageTiles: tiles,
      groundView: () => ({ footprint: FOOTPRINT, eye: [0, 2, 2], focalPx: 800 }),
    }),
    uploadUnseen,
    tiles,
  }
}

/** A tribe's ring in the middle of the map, beside nobody. */
const TRIBE_RING = [
  { u: 0.35, v: 0.35 },
  { u: 0.65, v: 0.35 },
  { u: 0.65, v: 0.65 },
  { u: 0.35, v: 0.65 },
]

/**
 * A scene with an authored year whose one region is filled, and one tribe beside it, laid on the relief.
 * @returns what {@link build} returns, the fills and the tribe built
 */
function withTribe(): ReturnType<typeof build> {
  const built = build()
  built.sources.regionSet = {
    ...AUTHORED,
    // The two territories whose common ground the hatches' fixture stripes.
    authored: {
      bbox: META.bbox,
      year: {
        registry: {
          territories: [
            { id: 'a', suzerain: null },
            { id: 'b', suzerain: null },
          ],
        },
      },
    },
  } as unknown as RegionSet
  built.sources.tintLevels = [[{ r: 200, g: 40, b: 10 }]]
  built.sources.tribes = [{ territory: 'prussians', colour: '#41580b', rings: [TRIBE_RING] }]
  built.layers.rebuildRelief()
  built.layers.setTexture(new DataTexture(new Uint8Array(16), 2, 2))
  built.layers.rebuildFills()
  return built
}

/**
 * The tribe mesh in a scene, found by its draw order.
 * @param scene - the scene
 * @returns the mesh, or `undefined` when none is drawn
 */
function tribeMesh(scene: Scene):
  | {
      renderOrder: number
      geometry: BufferGeometry
      material: { transparent: boolean; uniforms: Record<string, { value: unknown } | undefined> }
    }
  | undefined {
  return scene.children.find((child) => child.renderOrder === TRIBE_RENDER_ORDER) as unknown as
    ReturnType<typeof tribeMesh> | undefined
}

/** Read the geometry of whatever is at a scene slot — a `Mesh` or a line layer's object. */
const geometryOf = (object: unknown): { dispose: () => void } =>
  (object as { geometry: { dispose: () => void } }).geometry

/** Read the material of whatever is at a scene slot. */
const materialOf = (object: unknown): { wireframe: boolean } =>
  (object as { material: { wireframe: boolean } }).material

/**
 * The border passes of the line work at a scene slot: one composed layer per level of homage, each holding
 * its passes.
 * @param scene - the scene
 * @param slot - where the border handle sits
 * @returns every pass, level by level
 */
const borderStrokes = (scene: Scene, slot = 0): LineSegments2[] =>
  (scene.children[slot]?.children ?? []).flatMap((level) => level.children) as LineSegments2[]

afterEach(() => {
  vi.restoreAllMocks()
})

/**
 * A child, or the test fails here, naming it.
 * @param parent - where to look
 * @param index - which child
 * @returns the child
 */
function child(parent: Object3D | undefined, index: number): Object3D {
  const found = parent?.children[index]
  if (found === undefined) throw new Error(`no child ${String(index)}`)
  return found
}

/**
 * The event layer's groups: the lights, the pins (after their shadows), and the icons' close-up and far-away forms.
 * @param scene - the scene the layers drew into
 * @returns the groups
 */
function eventGroups(scene: Scene): {
  lights: Object3D
  pins: Object3D
  close: Object3D
  afar: Object3D
} {
  const events = child(scene, 0)
  const icons = child(events, 3)
  return {
    lights: child(events, 0),
    pins: child(child(events, 2), 0),
    close: child(icons, 0),
    afar: child(icons, 1),
  }
}

/**
 * How many lights the events' rig holds.
 * @param scene - the scene the layers drew into
 * @returns the count
 */
function lightsOf(scene: Scene): number {
  let count = 0
  eventGroups(scene).lights.traverse((object) => {
    if (object instanceof Light) count++
  })
  return count
}

/** A battle in the middle of the map's frame, for the event layer. */
const BATTLE: ContentEvent = {
  id: 'e1',
  title: { fr: 'Bataille', en: null },
  type: { id: 't', name: { fr: 'Bataille', en: null }, icon: 'swords', colour: '#e3170a' },
  date: {
    kind: 'instant',
    at: { year: 1100, month: null, day: null, calendar: null, circa: false, margin: null },
  },
  place: {
    id: 'p',
    name: { fr: 'Lieu', en: null },
    lon: 0,
    lat: 48,
    wikidata: null,
    existsFrom: null,
    existsTo: null,
  },
  actors: [],
  description: null,
  sources: [],
  wikidata: null,
  engine: null,
}

/** A clock for the frames: each call ten seconds on, past any fade of the levels of detail. */
let clock = 0
const tick = (): number => (clock += 10)

const city = (id: string, year: number): ContentCity => ({
  id,
  place: {
    id: `p${id}`,
    name: { fr: id, en: null },
    lon: 0,
    lat: 48,
    wikidata: null,
    existsFrom: null,
    existsTo: null,
  },
  date: {
    kind: 'instant',
    at: { year, month: null, day: null, calendar: null, circa: false, margin: null },
  },
  importance: 'capital',
  reasons: [],
  testimonies: [],
  holder: null,
  person: null,
  communities: [],
  chain: null,
  periodName: null,
  showInAtlas: true,
})

describe('createMapLayers', () => {
  describe('happy path', () => {
    it('stands an event whose type has the pin as a pin, and a battle as an icon', () => {
      const { scene, sources, layers } = build()
      sources.events = [BATTLE, { ...BATTLE, id: 'e2', type: { ...BATTLE.type, icon: 'pin' } }]
      sources.askedYear = 1100
      sources.mapDrawn = true
      layers.rebuildEvents()
      const { pins, afar } = eventGroups(scene)
      expect(pins.children).toHaveLength(1)
      expect(afar.children).toHaveLength(1)
    })

    it('paints a pin’s head in its event type’s colour', () => {
      const { scene, sources, layers } = build()
      sources.events = [{ ...BATTLE, type: { ...BATTLE.type, icon: 'pin', colour: '#1565e8' } }]
      sources.askedYear = 1100
      sources.mapDrawn = true
      layers.rebuildEvents()
      const head = child(child(eventGroups(scene).pins, 0), 1) as Mesh<never, MeshLambertMaterial>
      expect(head.material.color.getHexString()).not.toBe(new Color('#e3170a').getHexString())
      expect(head.material.color.b).toBeGreaterThan(head.material.color.r)
    })

    it('lights the pins when no event has an icon', () => {
      const { scene, sources, layers } = build()
      sources.events = [{ ...BATTLE, type: { ...BATTLE.type, icon: 'pin' } }]
      sources.askedYear = 1100
      sources.mapDrawn = true
      layers.rebuildEvents()
      const found: Light[] = []
      eventGroups(scene).lights.traverse((object) => {
        if (object instanceof Light) found.push(object)
      })
      expect(found.length).toBeGreaterThan(0)
    })

    // CMS-495: one rule with the Cartographer (`core/data/cityName`) — the layers of these tests read in English.
    // ATLAS-448: a name of the time in French only is still written to an English reader — the fallback's last language
    it('writes a city by its name of the time in the reader’s language, and by its place’s name without one', () => {
      const { sources, layers } = build()
      sources.cities = [
        ankara('named', [
          { language: 'fr', form: 'Ancyre' },
          { language: 'en', form: 'Ancyra' },
        ]),
        ankara('french-only', [{ language: 'fr', form: 'Ancyre' }]),
        ankara('unnamed', null),
      ]
      sources.askedYear = 1100
      sources.mapDrawn = true
      NAME_STUB.mockClear()
      layers.rebuildEvents()
      expect(NAME_STUB.mock.calls.map(([name]) => name)).toEqual(['Ancyra', 'Ancyre', 'Ankara'])
    })

    it('draws the cities of a content that has no event, and frees them on the next build', () => {
      const { scene, sources, layers } = build()
      const paris: ContentCity = {
        id: 'c1',
        place: {
          id: 'p',
          name: { fr: 'Paris', en: null },
          lon: 0,
          lat: 48,
          wikidata: null,
          existsFrom: null,
          existsTo: null,
        },
        date: BATTLE.date,
        importance: 'capital',
        reasons: [],
        testimonies: [],
        holder: null,
        person: null,
        communities: [],
        chain: null,
        periodName: null,
        showInAtlas: true,
      }
      sources.cities = [paris]
      sources.askedYear = 1100
      sources.mapDrawn = true
      const sprites = (): Sprite[] => {
        const found: Sprite[] = []
        scene.traverse((object) => {
          if (object instanceof Sprite) found.push(object as Sprite)
        })
        return found
      }

      layers.rebuildEvents()
      const first = sprites()
      expect(first).toHaveLength(2) // the mark and the name
      const freed = vi.spyOn(first[0]?.material as Material, 'dispose')
      layers.rebuildEvents()

      expect(sprites()).toHaveLength(2)
      expect(freed).toHaveBeenCalled()
    })

    it('draws a city on the year its sheet is dated, and on no other', () => {
      // The dev, 2026-11-18: the cities entered for 1100 stood on 1200 and 1300 (ATLAS-341).
      const { scene, sources, layers } = build()
      sources.cities = [city('a', 1100), city('b', 1100), city('c', 1200)]
      sources.mapDrawn = true
      const sprites = (): number => {
        let found = 0
        scene.traverse((object) => {
          if (object instanceof Sprite) found += 1
        })
        return found
      }

      sources.askedYear = 1100
      layers.rebuildEvents()
      // A mark and a name each.
      expect(sprites()).toBe(4)

      sources.askedYear = 1200
      layers.rebuildEvents()
      expect(sprites()).toBe(2)

      sources.askedYear = 1300
      layers.rebuildEvents()
      expect(sprites()).toBe(0)
    })

    it.each<[string, 'swords' | 'pin', boolean]>([
      ['gives its point up to a battle’s icon standing on it', 'swords', false],
      ['keeps its point under a plain pin', 'pin', true],
    ])('one sign per place: a city %s', (_name, icon, pointShown) => {
      // The dev, 2026-11-17: the crown stood on Jerusalem's point and hid the « J » of its name.
      const { scene, sources, layers } = build()
      sources.events = [{ ...BATTLE, type: { ...BATTLE.type, icon } }]
      // A capital on the battle's own place.
      sources.cities = [
        {
          id: 'c1',
          place: {
            id: 'p',
            name: { fr: 'Paris', en: null },
            lon: 0,
            lat: 48,
            wikidata: null,
            existsFrom: null,
            existsTo: null,
          },
          date: BATTLE.date,
          importance: 'capital',
          reasons: [],
          testimonies: [],
          holder: null,
          person: null,
          communities: [],
          chain: null,
          periodName: null,
          showInAtlas: true,
        },
      ]
      sources.askedYear = 1100
      sources.mapDrawn = true
      layers.rebuildEvents()

      layers.frame(0, 100, tick())

      // The cities' group holds each city's two sprites, its point first.
      const cities: Sprite[] = []
      scene.traverse((object) => {
        const order = object.parent?.renderOrder
        const ofCities = order === CITY_RENDER_ORDER || order === CITY_UNDER_NAMES_ORDER
        if (object instanceof Sprite && ofCities) {
          cities.push(object as Sprite)
        }
      })
      expect(cities).toHaveLength(2)
      expect(cities[0]?.visible).toBe(pointShown)
    })

    it('stands the dev’s preview with the events, whatever the content holds, lit as a building is', () => {
      // The dev, 2026-11-17: a cathedral at Cologne, a kind no event type of the content can choose yet.
      const previewed = build(true, undefined, [{ lon: 0, lat: 48, kind: 'cathedral' }])
      previewed.sources.askedYear = 1100
      previewed.sources.mapDrawn = true
      previewed.layers.rebuildEvents()
      const plain = build()
      plain.sources.events = [BATTLE]
      plain.sources.askedYear = 1100
      plain.sources.mapDrawn = true
      plain.layers.rebuildEvents()

      // One flat drawing for the cathedral, though the content holds no event.
      expect(eventGroups(previewed.scene).afar.children).toHaveLength(1)
      // The counter-light comes with a building, and only with one.
      expect(lightsOf(previewed.scene)).toBe(lightsOf(plain.scene) + 1)
    })

    it('carries each frame’s zoom and camera to the icons', () => {
      const { scene, sources, layers } = build()
      sources.events = [BATTLE]
      sources.askedYear = 1100
      sources.mapDrawn = true
      layers.rebuildEvents()
      const { close, afar } = eventGroups(scene)
      layers.frame(0, 100, tick())
      expect([close.visible, afar.visible]).toEqual([false, true])
      layers.frame(1, 100, tick())
      expect([close.visible, afar.visible]).toEqual([true, false])
      // The icon is an instance (ATLAS-289): its pose is read back from its kind's first piece.
      const piece = child(close, 1).children[0] as InstancedMesh
      const poseOf = (): Matrix4 => {
        const matrix = new Matrix4()
        piece.getMatrixAt(0, matrix)
        return matrix
      }
      const before = poseOf()
      layers.faceCamera({ position: new Vector3(3, 2, 5), quaternion: new Quaternion() }, 0)
      expect(poseOf().equals(before)).toBe(false)
    })

    it('stands no event before the map is drawn, and stands them once it is', () => {
      const { scene, sources, layers } = build()
      sources.events = [BATTLE]
      layers.rebuildEvents()
      expect(scene.children).toHaveLength(0)
      sources.askedYear = 1100
      sources.mapDrawn = true
      layers.rebuildEvents()
      expect(scene.children).toHaveLength(1)
    })

    // The dev, 2026-11-02: the events of 1100 were still on the map of 1200.
    it('takes the events of 1100 off when 1200 is asked, and stands them again on 1100', () => {
      const { scene, sources, layers } = build()
      sources.events = [{ ...BATTLE, type: { ...BATTLE.type, icon: 'pin' } }]
      sources.mapDrawn = true
      const pinsAt = (year: number): number => {
        sources.askedYear = year
        layers.rebuildEvents()
        return eventGroups(scene).pins.children.length
      }
      expect([pinsAt(1100), pinsAt(1200), pinsAt(1100)]).toEqual([1, 0, 1])
    })

    it('draws nothing until something is rebuilt', () => {
      expect(build().scene.children).toHaveLength(0)
    })

    it('adds the relief to the scene, with the wall that gives it thickness', () => {
      // Two objects, not one: the wall meets the same surface vertex for vertex, so it is built from
      // the same grid at the same moment. Rebuilt apart it would drift the first time the curve moved.
      const { scene, layers } = build()
      layers.rebuildRelief()
      expect(scene.children).toHaveLength(2)
    })

    it('re-derives the relief grid from the live shaping, so the smoothing and shore sliders apply', () => {
      // Until 2026-10-16 the mesh was rebuilt on the grid derived at startup: the smoothing slider did
      // nothing at all, and a shore ramp would have done nothing either.
      const { sources, dev, layers } = build()
      const before = sources.reliefSource
      dev.relief.shoreRamp = 0
      layers.rebuildRelief()
      expect(sources.reliefSource).not.toBe(before)
      expect(sources.reliefSource).toBe(DEM)
    })

    it('builds the relief at the subdivision the panel asks for', () => {
      const { scene, dev, layers } = build()
      dev.relief.segments = 4
      layers.rebuildRelief()
      // 4 segments on X over a square grid: 5 × 5 vertices.
      const count = (
        scene.children[0] as unknown as { geometry: BufferGeometry }
      ).geometry.getAttribute('position').count
      expect(count).toBe(25)
    })

    it('builds the wall at the same subdivision as the relief it closes', () => {
      const { scene, dev, layers } = build()
      // The wall is a group of two meshes: the section along the land, and the board below it.
      const wallVertices = (): number =>
        (scene.children[1]?.children ?? []).reduce(
          (sum, part) =>
            sum +
            (part as unknown as { geometry: BufferGeometry }).geometry.getAttribute('position')
              .count,
          0
        )
      dev.relief.segments = 4
      layers.rebuildRelief()
      const coarse = wallVertices()
      dev.relief.segments = 8
      layers.rebuildRelief()
      expect(wallVertices()).toBeGreaterThan(coarse)
    })

    it('drapes the lines on the subdivision the panel asks for, read live', () => {
      // The relief is a 400 m plateau on a -20 m sea: between two coarse vertices the surface ramps,
      // so the height under a point next to the plateau depends on where the vertices fall.
      const { sources, dev } = build()
      const projection = createLayerProjection(dev, sources)
      dev.relief.segments = 2
      const coarse = projection.draped(0.3, 0.5)[1]
      dev.relief.segments = 7
      expect(projection.draped(0.3, 0.5)[1]).not.toBeCloseTo(coarse, 6)
    })

    it('leaves the relief alone when the edge is not cut', () => {
      const { scene, dev, layers } = build()
      dev.frame.edgeShow = false
      layers.rebuildRelief()
      expect(scene.children).toHaveLength(1)
    })

    it('adds each overlay exactly once', () => {
      const { scene, layers } = build()
      layers.rebuildRelief()
      layers.rebuildCoastline()
      layers.rebuildRhumb()
      layers.rebuildBorders()
      // The relief brings its wall, so five objects for four rebuilds.
      expect(scene.children).toHaveLength(5)
    })
  })

  describe('variants', () => {
    it('lays the territory’s banner on the overlay and its hidden soiled ground on the map while its switch is on', () => {
      const { overlay, scene } = build(true, createSeparateImagesBlur(), [], true)
      expect(overlay.children).toHaveLength(1)
      expect(scene.children).toHaveLength(1)
      expect(scene.children[0]?.visible).toBe(false)
    })

    it('builds no banner at all while its switch is off', () => {
      const { overlay, scene, layers } = build()
      expect(overlay.children).toHaveLength(0)
      expect(scene.children).toHaveLength(0)
      // The pointer rests on nothing: no layer to tell, and nothing thrown.
      expect(() => {
        layers.pointTerritory({ u: 0.5, v: 0.5 })
      }).not.toThrow()
    })

    it('replaces a layer rather than stacking a second one', () => {
      const { scene, layers } = build()
      layers.rebuildCoastline()
      const first = scene.children[0]
      layers.rebuildCoastline()
      expect(scene.children).toHaveLength(1)
      expect(scene.children[0]).not.toBe(first)
    })

    it('frees the GPU resources of the layer it replaced', () => {
      const { scene, layers } = build()
      layers.rebuildCoastline()
      const freed = vi.spyOn(geometryOf(scene.children[0]), 'dispose')
      layers.rebuildCoastline()
      expect(freed).toHaveBeenCalled()
    })

    it('scales the relief by the exaggeration, eased toward zoomed-in', () => {
      const { scene, dev, layers } = build()
      dev.relief.exaggeration = 2
      dev.relief.exaggZoomIn = 0.5
      layers.rebuildRelief()
      layers.frame(0, 100, tick())
      const out = scene.children[0]?.scale.y ?? 0
      layers.frame(1, 100, tick())
      const inn = scene.children[0]?.scale.y ?? 0
      expect(out).toBeCloseTo(2)
      expect(inn).toBeCloseTo(1)
    })

    it('draws no border stroke for a tribe, whose fading colour is its limit', () => {
      const { scene, sources, layers } = build()
      sources.derivedBorders = { between: [], frontier: [] }
      sources.tribes = [{ territory: 'prussians', colour: '#41580b', rings: [TRIBE_RING] }]
      layers.rebuildBorders()
      expect(borderStrokes(scene)).toHaveLength(0)
    })

    it('lays a tribe on the relief beside the fills, transparent, in the pass after their opaque one', () => {
      const { scene, layers } = withTribe()
      const tribe = tribeMesh(scene)
      const fills = scene.children.find(
        (child) => child.renderOrder === FILL_RENDER_ORDER
      ) as unknown as { material: { transparent: boolean } } | undefined
      expect(tribe?.material.transparent).toBe(true)
      expect(fills?.material.transparent).toBe(false)
      expect(tribe?.geometry.getAttribute('edgeDistance').count).toBeGreaterThan(0)
      layers.dispose()
    })

    // QUAL-001: three sorts the transparent pass by renderOrder before depth, so a tribe ordered after the
    // lines painted over the coast and the rivers.
    it('draws the tribe before the coastline, the rhumbs, the rivers and the borders, after the paper sheet', () => {
      const { scene, sources, layers } = withTribe()
      sources.riverData = [
        {
          rank: 1,
          kind: 'River',
          name: null,
          points: [
            { u: 0.3, v: 0.4 },
            { u: 0.6, v: 0.5 },
          ],
        },
      ]
      sources.derivedBorders = BORDERS
      const lines = new Map<string, number[]>()
      for (const [name, rebuild] of [
        ['coastline', layers.rebuildCoastline],
        ['rhumbs', layers.rebuildRhumb],
        ['rivers', layers.rebuildRivers],
        ['borders', layers.rebuildBorders],
      ] as const) {
        const before = new Set(scene.children)
        rebuild()
        const orders: number[] = []
        for (const added of scene.children.filter((child) => !before.has(child)))
          added.traverse((object) => {
            const material = (object as { material?: { transparent?: boolean } }).material
            if (material?.transparent === true) orders.push(object.renderOrder)
          })
        lines.set(name, orders)
      }
      const tribe = tribeMesh(scene)?.renderOrder ?? Number.NaN
      for (const [name, orders] of lines) {
        expect(orders.length, name).toBeGreaterThan(0)
        for (const order of orders) expect(order, name).toBeGreaterThan(tribe)
      }
      expect(PAPER_SHEET_RENDER_ORDER).toBeLessThan(tribe)
    })

    it('writes the panel’s fade into the tribe’s uniforms each frame, with no rebuild', () => {
      const { scene, dev, layers } = withTribe()
      const tribe = tribeMesh(scene)
      dev.tribes.mode = 'outset'
      dev.tribes.widthKm = 30
      layers.frame(0, 100, tick())
      expect(tribeMesh(scene)).toBe(tribe)
      expect(tribe?.material.uniforms.featherWidth?.value).toBe(30)
      expect(tribe?.material.uniforms.featherShift?.value).toBe(30)
      dev.tribes.mode = 'inset'
      layers.frame(0, 100, tick())
      expect(tribe?.material.uniforms.featherShift?.value).toBe(0)
    })

    it('starts the tribe from core’s default fade', () => {
      const { scene } = withTribe()
      expect(tribeMesh(scene)?.material.uniforms.featherWidth?.value).toBe(TRIBE_FEATHER.widthKm)
    })

    it('hangs a freshly baked texture on the tribe as on the fills', () => {
      const { scene, layers } = withTribe()
      const baked = new DataTexture(new Uint8Array(16), 2, 2)
      layers.setTexture(baked)
      expect(tribeMesh(scene)?.material.uniforms.map?.value).toBe(baked)
    })

    it('re-lays the same patches on a new relief instead of measuring the distances again', () => {
      const measured = vi.spyOn(patchModule, 'tribePatches')
      const { layers } = withTribe()
      layers.rebuildSurface()
      expect(measured).toHaveBeenCalledTimes(1)
    })

    it('re-lays the same patches when a height-curve slider moves, the land mask present', () => {
      const measured = vi.spyOn(patchModule, 'tribePatches')
      const { dev, layers } = withTribe()
      dev.relief.peakTarget *= 1.5
      layers.rebuildSurface()
      expect(measured).toHaveBeenCalledTimes(1)
    })

    // QUAL-007: the fallback mask is derived afresh at every call, so keying on it never hit.
    it('re-lays the same patches on a new relief with the land mask failed, at the same sea level', () => {
      const measured = vi.spyOn(patchModule, 'tribePatches')
      const { sources, layers } = withTribe()
      sources.landMask = null
      layers.rebuildFills()
      layers.rebuildSurface()
      expect(measured).toHaveBeenCalledTimes(2)
    })

    it('measures again when the sea level moves with the land mask failed: the land itself moved', () => {
      const measured = vi.spyOn(patchModule, 'tribePatches')
      const { sources, dev, layers } = withTribe()
      sources.landMask = null
      layers.rebuildFills()
      dev.texture.seaLevel += 50
      layers.rebuildFills()
      expect(measured).toHaveBeenCalledTimes(3)
    })

    // ARCH-003: the regions cut a spill, so a new set of them is a new measure.
    it('measures again when the year’s regions change, the tribes staying the same', () => {
      const measured = vi.spyOn(patchModule, 'tribePatches')
      const { sources, layers } = withTribe()
      sources.regionSet = {
        ...AUTHORED,
        regions: [...AUTHORED.regions],
        authored: { bbox: META.bbox, year: { registry: { territories: [] } } },
      } as unknown as RegionSet
      layers.rebuildFills()
      expect(measured).toHaveBeenCalledTimes(2)
    })

    it('measures again when the year’s frame changes', () => {
      const measured = vi.spyOn(patchModule, 'tribePatches')
      const { sources, layers } = withTribe()
      const regions = sources.regionSet?.regions
      sources.regionSet = {
        ...AUTHORED,
        regions,
        authored: { bbox: { ...META.bbox, north: 61 }, year: { registry: { territories: [] } } },
      } as unknown as RegionSet
      layers.rebuildFills()
      expect(measured).toHaveBeenCalledTimes(2)
    })

    it('draws no tribe mesh for a year without a tribe', () => {
      const { scene, sources, layers } = withTribe()
      sources.tribes = []
      layers.rebuildFills()
      expect(tribeMesh(scene)).toBeUndefined()
    })

    it('frees the tribe mesh it replaces', () => {
      const { scene, layers } = withTribe()
      const freed = vi.spyOn(geometryOf(tribeMesh(scene)), 'dispose')
      layers.rebuildFills()
      expect(freed).toHaveBeenCalled()
    })

    it('builds one border layer per split level, hiding a vassal’s border from afar', () => {
      const { scene, sources, dev, layers } = build()
      sources.regionSet = AUTHORED
      sources.homageDepth = 1
      sources.derivedBorders = {
        between: [
          { pair: [0, 0], lines: BORDERS.between[0]?.lines ?? [] },
          {
            pair: [1, 1],
            lines: [
              [
                { u: 0.5, v: 0.2 },
                { u: 0.5, v: 0.8 },
              ],
            ],
          },
        ],
        frontier: [],
      }
      sources.borderPatterns = new Map([
        ['0:0', 'solid'],
        ['1:1', 'dashed'],
      ])
      sources.borderLevels = new Map([
        ['0:0', 0],
        ['1:1', 1],
      ])
      layers.rebuildBorders()
      // The levels' groups, the blur's quad beside them left out.
      const levels = (scene.children[0]?.children ?? []).filter((child) => child.type === 'Group')
      expect(levels).toHaveLength(2)
      layers.frame(0, 100, tick())
      expect(levels.map((level) => level.visible)).toEqual([true, false])
      layers.frame(1, 100, tick())
      expect(levels.map((level) => level.visible)).toEqual([true, true])
      dev.vassals.enabled = false
      layers.frame(0, 100, tick())
      expect(levels.map((level) => level.visible)).toEqual([true, true])
    })

    // ATLAS-828: a vassal tribe's limits — a border of states from afar, a tribe's frontier once it is shown. Mutation: the
    // passing lines not handed to the layer, or never faded.
    it('trades a vassal tribe’s line of afar for its own as the zoom shows it', () => {
      const { scene, sources, layers } = build()
      sources.regionSet = AUTHORED
      sources.homageDepth = 1
      const lines = BORDERS.between[0]?.lines ?? []
      sources.derivedBorders = {
        between: [{ pair: [0, 0], lines, until: 1 }],
        frontier: [],
        stagedFrontier: [{ from: 1, until: null, lines }],
      }
      sources.borderPatterns = new Map([['0:0', 'solid']])
      sources.borderLevels = new Map([['0:0', 0]])
      layers.rebuildBorders()
      const looks = (scene.children[0]?.children ?? []).filter((child) => child.type === 'Group')
      layers.frame(0, 100, tick())
      expect(looks.map((look) => look.visible)).toEqual([true, false])
      // A fade counts at most a short gap between two frames: enough frames to see it through.
      for (let i = 0; i < 20; i++) layers.frame(0.5, 100, tick())
      expect(looks.map((look) => look.visible)).toEqual([false, true])
    })

    it('shows every border level when the texture carries the colour, as the bake shows every territory', () => {
      const { scene, sources, layers } = build()
      sources.homageDepth = 1 // REGIONS: a payload year, never filled as geometry
      sources.derivedBorders = {
        between: [{ pair: [0, 0], lines: BORDERS.between[0]?.lines ?? [] }],
        frontier: [],
      }
      sources.borderPatterns = new Map([['0:0', 'solid']])
      sources.borderLevels = new Map([['0:0', 1]])
      layers.rebuildBorders()
      layers.frame(0, 100, tick())
      expect(scene.children[0]?.children[0]?.visible).toBe(true)
    })

    it('mixes the fills toward the vassals as the zoom comes in, with no rebuild', () => {
      const { scene, sources, layers } = build()
      sources.regionSet = AUTHORED
      sources.homageDepth = 1
      sources.tintLevels = [[{ r: 1, g: 2, b: 3 }], [{ r: 200, g: 40, b: 10 }]]
      layers.rebuildRelief()
      layers.setTexture(new DataTexture(new Uint8Array(16), 2, 2))
      layers.rebuildFills()
      const fill = scene.children.find(
        (child) => child.renderOrder === FILL_RENDER_ORDER
      ) as unknown as {
        material: { uniforms: { detail: { value: number } } }
      }
      layers.frame(0, 100, tick())
      expect(fill.material.uniforms.detail.value).toBe(0)
      // A fade counts at most a short gap between two frames (ATLAS-304): enough frames to see it through.
      for (let i = 0; i < 20; i++) layers.frame(0.5, 100, tick())
      expect(fill.material.uniforms.detail.value).toBe(1)
    })

    // Three tint levels: the direct vassals at the second level of detail, theirs at the third, each change
    // faded in time — never with the zoom (`files/plans/atlas/detail-levels.md`).
    it('shows the direct vassals at the second level and two ranks at the third, faded in time', () => {
      const { scene, sources, layers } = build()
      sources.regionSet = AUTHORED
      sources.homageDepth = 2
      sources.tintLevels = [
        [{ r: 1, g: 2, b: 3 }],
        [{ r: 100, g: 20, b: 5 }],
        [{ r: 200, g: 40, b: 10 }],
      ]
      layers.rebuildRelief()
      layers.setTexture(new DataTexture(new Uint8Array(16), 2, 2))
      layers.rebuildFills()
      const fill = scene.children.find(
        (child) => child.renderOrder === FILL_RENDER_ORDER
      ) as unknown as {
        material: { uniforms: { detail: { value: number } } }
      }
      // Frames at 60 a second up to a time: a fade counts at most a short gap between two frames (ATLAS-304).
      let at = 0
      const detailAt = (zoom: number, seconds: number): number => {
        layers.frame(zoom, 100, at)
        while (at < seconds) {
          at = Math.min(seconds, at + 1 / 60)
          layers.frame(zoom, 100, at)
        }
        return fill.material.uniforms.detail.value
      }

      expect(detailAt(0, 0)).toBe(0)
      // Into the third level: halfway through the fade, half the way to the deepest level.
      expect(detailAt(0.9, DETAIL_FADE_SECONDS / 2)).toBeCloseTo(1, 1)
      expect(detailAt(0.9, 10)).toBe(2)
      expect(detailAt(0.5, 20)).toBe(1)
    })

    it('reads the border dashes in screen pixels, from the scale the frame passes', () => {
      const { scene, layers } = build()
      layers.rebuildBorders()
      layers.frame(0.5, 640, tick())
      for (const stroke of borderStrokes(scene)) expect(stroke.material.dashScale).toBe(640)
    })

    it('tracks the relief scale on everything draped over it', () => {
      // A draped layer is built against an unexaggerated surface; miss this and it floats by the
      // exaggeration ratio — invisible on a plain, glaring along a crest.
      const { scene, dev, layers } = build()
      dev.relief.exaggeration = 3
      dev.relief.exaggZoomIn = 1
      layers.rebuildRelief()
      layers.rebuildBorders()
      layers.frame(0, 100, tick())
      // The relief adds its wall between itself and the borders, so the borders are the third child.
      const relief = scene.children[0]?.scale.y ?? 0
      const borders = scene.children[2]?.scale.y ?? 0
      expect(borders).toBeCloseTo(relief)
    })

    it('tracks the relief scale on the coastline, now laid on the relief at the shore', () => {
      const { scene, dev, layers } = build()
      dev.relief.exaggeration = 3
      dev.relief.exaggZoomIn = 1
      layers.rebuildRelief()
      layers.rebuildCoastline()
      layers.frame(0, 100, tick())
      const relief = scene.children[0]?.scale.y ?? 0
      const coastline = scene.children[2]?.scale.y ?? 0
      expect(relief).toBeCloseTo(3)
      expect(coastline).toBeCloseTo(relief)
    })

    it('hands the coastline the depth bias from the panel, so the relief never hides it', () => {
      const { scene, dev, layers } = build()
      dev.coast.depthBias = 0.013
      layers.rebuildCoastline()
      // A fat line since CORE-421: drawn in the frontier's width over the tints.
      const material = (scene.children[0] as unknown as { material: LineMaterial }).material
      const shader = compileHook(material, new LineMaterial().vertexShader)
      expect(shader.uniforms[DEPTH_BIAS_UNIFORM]).toEqual({ value: 0.013 })
    })

    it('pulls the borders toward the camera rather than lifting them off the colours they bound', () => {
      const { scene, layers } = build()
      layers.rebuildBorders()
      const strokes = borderStrokes(scene)
      expect(strokes.length).toBeGreaterThan(0)
      for (const stroke of strokes) {
        const shader = compileHook(stroke.material, new LineMaterial().vertexShader)
        expect(shader.uniforms[DEPTH_BIAS_UNIFORM]).toEqual({ value: DRAPED_DEPTH_BIAS })
      }
    })

    it('pulls the rivers toward the camera rather than lifting them off the valleys they run in', () => {
      const { scene, sources, layers } = build()
      sources.riverData = [
        {
          rank: 1,
          kind: 'River',
          name: null,
          points: [
            { u: 0.3, v: 0.4 },
            { u: 0.6, v: 0.5 },
          ],
        },
      ]
      layers.rebuildRivers()
      const strokes = scene.children[0]?.children ?? []
      expect(strokes.length).toBeGreaterThan(0)
      for (const stroke of strokes) {
        const shader = compileHook(
          (stroke as LineSegments2).material,
          new LineMaterial().vertexShader
        )
        expect(shader.uniforms[DEPTH_BIAS_UNIFORM]).toEqual({ value: DRAPED_DEPTH_BIAS })
      }
    })

    it('cuts rivers and borders on the relief grid, so a long segment follows the surface', () => {
      // One river segment across a third of the map: drawn as one chord it would float over every valley.
      const { scene, sources, layers } = build()
      sources.riverData = [
        {
          rank: 1,
          kind: 'River',
          name: null,
          points: [
            { u: 0.3, v: 0.4 },
            { u: 0.6, v: 0.5 },
          ],
        },
      ]
      layers.rebuildRivers()
      const river = scene.children[0]?.children[0] as LineSegments2
      expect(river.geometry.getAttribute('instanceStart').count).toBeGreaterThan(1)
      scene.clear()
      layers.rebuildBorders()
      const [border] = borderStrokes(scene)
      // BORDERS holds one segment, across six tenths of the map.
      expect(border?.geometry.getAttribute('instanceStart').count).toBeGreaterThan(1)
    })

    it('lays an authored year on the relief as geometry, following the exaggeration and the texture', () => {
      const { scene, sources, dev, layers } = build()
      sources.regionSet = AUTHORED
      sources.tintLevels = [[{ r: 200, g: 40, b: 10 }]]
      dev.relief.exaggeration = 2
      dev.relief.exaggZoomIn = 1
      layers.rebuildRelief()
      layers.setTexture(new DataTexture(new Uint8Array(16), 2, 2))
      layers.rebuildFills()
      layers.frame(0, 100, tick())
      const fill = scene.children.find((child) => child.renderOrder === 1)
      expect(fill).toBeDefined()
      expect(fill?.scale.y).toBeCloseTo(2)
      const next = new DataTexture(new Uint8Array(16), 2, 2)
      layers.setTexture(next)
      expect(
        (fill as unknown as { material: { uniforms: { map: { value: unknown } } } }).material
          .uniforms.map.value
      ).toBe(next)
    })

    it('replaces the fill on a second build instead of stacking one, and clears it when the switch goes off', () => {
      const { scene, sources, dev, layers } = build()
      sources.regionSet = AUTHORED
      sources.tintLevels = [[{ r: 200, g: 40, b: 10 }]]
      layers.rebuildRelief()
      layers.setTexture(new DataTexture(new Uint8Array(16), 2, 2))
      layers.rebuildFills()
      const first = scene.children.find((child) => child.renderOrder === FILL_RENDER_ORDER)
      let freed = 0
      ;(first as unknown as { material: Material }).material.addEventListener('dispose', () => {
        freed += 1
      })
      layers.rebuildFills()
      expect(
        scene.children.filter((child) => child.renderOrder === FILL_RENDER_ORDER)
      ).toHaveLength(1)
      expect(freed).toBe(1)
      dev.political.exactFills = false
      layers.rebuildFills()
      expect(scene.children.some((child) => child.renderOrder === FILL_RENDER_ORDER)).toBe(false)
    })

    // The tiles are drawn on the relief's own geometry: freeing the fills must leave the relief whole.
    it('draws the fills over the relief’s very geometry, and never frees it with them', () => {
      const { scene, sources, layers } = build()
      sources.regionSet = AUTHORED
      sources.tintLevels = [[{ r: 200, g: 40, b: 10 }]]
      layers.rebuildRelief()
      layers.setTexture(new DataTexture(new Uint8Array(16), 2, 2))
      layers.rebuildFills()
      const relief = layers.pickTarget() as Mesh
      const fill = scene.children.find((child) => child.renderOrder === FILL_RENDER_ORDER) as Mesh
      let freed = 0
      relief.geometry.addEventListener('dispose', () => {
        freed += 1
      })
      layers.rebuildFills()
      expect([fill.geometry === relief.geometry, freed]).toEqual([true, 0])
    })

    // The dev, 2026-12-14: a year's image tiles not in leaves it uncoloured — said, never silent.
    it('says so when an authored year’s image tiles are not in yet', () => {
      const { sources, layers } = build()
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
      sources.regionSet = AUTHORED
      sources.tintLevels = [[{ r: 200, g: 40, b: 10 }]]
      sources.imageTiles = null
      layers.rebuildRelief()
      layers.setTexture(new DataTexture(new Uint8Array(16), 2, 2))
      layers.rebuildFills()
      expect(warn).toHaveBeenCalledWith(expect.stringContaining('its image tiles'))
    })

    it('says so when an authored year cannot be filled yet, rather than leaving it uncoloured in silence', () => {
      const { sources, layers } = build()
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
      sources.regionSet = AUTHORED
      sources.tintLevels = [[{ r: 200, g: 40, b: 10 }]]
      layers.rebuildRelief()
      layers.rebuildFills() // no texture yet
      expect(warn).toHaveBeenCalledWith(expect.stringContaining('the texture'))
    })

    it('lays no fill for a payload year, nor for an authored one with the switch off', () => {
      const { scene, sources, dev, layers } = build()
      sources.tintLevels = [[{ r: 200, g: 40, b: 10 }]]
      layers.rebuildRelief()
      layers.setTexture(new DataTexture(new Uint8Array(16), 2, 2))
      const count = scene.children.length
      layers.rebuildFills() // REGIONS, a payload year
      expect(scene.children.length).toBe(count)
      sources.regionSet = AUTHORED
      dev.political.exactFills = false
      layers.rebuildFills()
      expect(scene.children.length).toBe(count)
    })

    it('repaints the coastline without rebuilding it', () => {
      const { scene, layers } = build()
      layers.rebuildCoastline()
      const before = scene.children[0]
      layers.setCoastColor('#123456')
      expect(scene.children[0]).toBe(before)
    })

    it('flips the relief wireframe on the live material', () => {
      const { scene, layers } = build()
      layers.rebuildRelief()
      layers.setWireframe(true)
      expect(materialOf(scene.children[0]).wireframe).toBe(true)
    })
  })

  describe('managed errors', () => {
    it('builds nothing before the elevation has loaded', () => {
      const { scene, layers } = build(false)
      layers.rebuildRelief()
      layers.rebuildCoastline()
      layers.rebuildRhumb()
      layers.rebuildRivers()
      expect(scene.children).toHaveLength(0)
    })

    it('still traces a coastline without the mask, falling back on elevation', () => {
      // Visibly wrong in the Dutch polders, but a degraded map beats a blank canvas.
      const { scene, sources, layers } = build()
      sources.landMask = null
      layers.rebuildCoastline()
      expect(scene.children).toHaveLength(1)
    })

    it('draws no borders when the reader has turned them off', () => {
      const { scene, dev, layers } = build()
      dev.political.showBorders = false
      layers.rebuildBorders()
      expect(scene.children).toHaveLength(0)
    })

    it('draws no borders before a year has been derived', () => {
      const { scene, sources, layers } = build()
      sources.derivedBorders = null
      layers.rebuildBorders()
      expect(scene.children).toHaveLength(0)
    })
  })

  describe('unmanaged errors', () => {
    it('takes a border pair naming territories it has never heard of', () => {
      // The raster indexes regions; a stale region set must give a plain border, not an exception.
      const { scene, sources, layers } = build()
      sources.regionSet = null
      layers.rebuildBorders()
      expect(scene.children).toHaveLength(1)
    })

    it('frames a map with nothing on it', () => {
      const { layers } = build(false)
      expect(() => {
        layers.frame(0.5, 100, tick())
      }).not.toThrow()
    })
  })

  describe('edge cases', () => {
    it('empties the scene on teardown', () => {
      const { scene, layers } = build()
      layers.rebuildRelief()
      layers.rebuildCoastline()
      layers.rebuildRhumb()
      layers.rebuildBorders()
      layers.dispose()
      expect(scene.children).toHaveLength(0)
    })

    // ATLAS-304: the layers blur through the method they are handed. The lighter one gives the three blurs one set of
    // images to take turns in; the standard, very high level, gives each its own.
    it('lays the borders’, the names’ and the icons’ blurs from one image with the lighter method', () => {
      const { scene, sources, layers } = build(true, createSharedImagesBlur())
      layers.rebuildRelief()
      layers.rebuildBorders()
      sources.yearNames = {
        levels: [
          {
            placed: [
              {
                territory: 'p',
                text: 'A',
                form: 'short',
                piece: 0,
                size: 2,
                glyphs: [{ x: 5, y: 5, angle: 0 }],
              },
            ],
            tooSmall: [],
          },
        ],
        gridWidth: 11,
        gridHeight: 11,
        unnamed: [],
      }
      sources.nameSheet = {
        image: document.createElement('canvas'),
        halo: document.createElement('canvas'),
        cells: new Map([['A', { u0: 0, u1: 1, v0: 0, v1: 1, advance: 0.5 }]]),
        ascent: 0.75,
        descent: 0.25,
      }
      layers.rebuildNames()
      sources.events = [BATTLE]
      sources.askedYear = 1100
      sources.mapDrawn = true
      layers.rebuildEvents()
      const read = new Set<unknown>()
      let quads = 0
      scene.traverse((object) => {
        const uniforms = (object as { material?: { uniforms?: { blurred?: { value: unknown } } } })
          .material?.uniforms
        if (uniforms?.blurred === undefined) return
        quads += 1
        read.add(uniforms.blurred.value)
      })
      expect([quads, read.size]).toEqual([3, 1])
    })

    it('lays the borders’, the names’ and the icons’ blurs each from an image of its own with the standard method', () => {
      const { scene, sources, layers } = build()
      layers.rebuildRelief()
      layers.rebuildBorders()
      sources.yearNames = {
        levels: [
          {
            placed: [
              {
                territory: 'p',
                text: 'A',
                form: 'short',
                piece: 0,
                size: 2,
                glyphs: [{ x: 5, y: 5, angle: 0 }],
              },
            ],
            tooSmall: [],
          },
        ],
        gridWidth: 11,
        gridHeight: 11,
        unnamed: [],
      }
      sources.nameSheet = {
        image: document.createElement('canvas'),
        halo: document.createElement('canvas'),
        cells: new Map([['A', { u0: 0, u1: 1, v0: 0, v1: 1, advance: 0.5 }]]),
        ascent: 0.75,
        descent: 0.25,
      }
      layers.rebuildNames()
      sources.events = [BATTLE]
      sources.askedYear = 1100
      sources.mapDrawn = true
      layers.rebuildEvents()
      const read = new Set<unknown>()
      let quads = 0
      scene.traverse((object) => {
        const uniforms = (object as { material?: { uniforms?: { blurred?: { value: unknown } } } })
          .material?.uniforms
        if (uniforms?.blurred === undefined) return
        quads += 1
        read.add(uniforms.blurred.value)
      })
      expect([quads, read.size]).toEqual([3, 3])
    })

    // ATLAS-304: a blur's own images go with its layer, and the method the layers were handed goes with them.
    it('frees a blur’s own images with its layer, and the blur method with the layers', () => {
      const method = createSeparateImagesBlur()
      const { layers } = build(true, method)
      layers.rebuildRelief()
      layers.rebuildBorders()
      const images = vi.spyOn(WebGLRenderTarget.prototype, 'dispose')
      const freed = vi.spyOn(method, 'dispose')
      layers.dispose()
      expect([images.mock.calls.length, freed.mock.calls.length]).toEqual([2, 1])
      images.mockRestore()
    })

    it('frees the relief geometry on teardown, not just unparents it', () => {
      const { scene, layers } = build()
      layers.rebuildRelief()
      const freed = vi.spyOn(geometryOf(scene.children[0]), 'dispose')
      layers.dispose()
      expect(freed).toHaveBeenCalled()
    })

    it('takes a resize with no fat-line layer built yet', () => {
      const { layers } = build()
      expect(() => {
        layers.setResolution(800, 600)
      }).not.toThrow()
    })
  })
})

// The title's centre on Z and its height, after a rebuild with the frame tuned as given.
const titleAt = (tune: (frame: ReturnType<typeof createDevState>['frame']) => void) => {
  const { scene, dev, layers } = build()
  tune(dev.frame)
  layers.rebuildFrame()
  const title = scene.getObjectByName(MAP_TITLE_OBJECT) as unknown as { geometry: BufferGeometry }
  title.geometry.computeBoundingBox()
  const box = title.geometry.boundingBox
  if (box === null) throw new Error('no title geometry')
  return { z: (box.min.z + box.max.z) / 2, y: box.min.y, lift: dev.frame.lift }
}

// QUAL-021: the sheet's and the rose's builders were reached by no test until 2026-10-27.
describe('rebuildFrame and rebuildRose', () => {
  describe('happy path', () => {
    it('lays the sheet, the border, the degrees and the title on the scene', () => {
      const { scene, layers } = build()
      layers.rebuildFrame()
      expect(scene.children).toHaveLength(4)
    })

    it('stands one compass rose on the scene', () => {
      const { scene, layers } = build()
      layers.rebuildRose()
      expect(scene.children).toHaveLength(1)
    })
  })

  describe('variants', () => {
    it('prints no title when the title is switched off', () => {
      const { scene, dev, layers } = build()
      dev.frame.titleShow = false
      layers.rebuildFrame()
      expect(scene.children).toHaveLength(3)
    })

    it('lays nothing when the sheet and border are switched off', () => {
      const { scene, dev, layers } = build()
      layers.rebuildFrame()
      dev.frame.show = false
      layers.rebuildFrame()
      expect(scene.children).toHaveLength(0)
    })
  })

  describe('managed errors', () => {
    it('lays no frame before the elevation is in', () => {
      const { scene, layers } = build(false)
      layers.rebuildFrame()
      expect(scene.children).toHaveLength(0)
    })
  })

  // L4: N/A — nothing asynchronous is awaited; the SVG textures load on their own

  describe('edge cases', () => {
    it('replaces the frame on a rebuild rather than stacking a second one', () => {
      const { scene, layers } = build()
      layers.rebuildFrame()
      layers.rebuildFrame()
      expect(scene.children).toHaveLength(4)
    })

    it('frees the previous vellum when the frame is rebuilt', () => {
      const { layers } = build()
      layers.rebuildFrame()
      const freed = vi.spyOn(DataTexture.prototype, 'dispose')
      layers.rebuildFrame()
      expect(freed).toHaveBeenCalled()
      freed.mockRestore()
    })

    it('replaces the rose on a rebuild rather than stacking a second one', () => {
      const { scene, layers } = build()
      layers.rebuildRose()
      layers.rebuildRose()
      expect(scene.children).toHaveLength(1)
    })

    // The title is placed from the frame's outer edge, so it keeps its distance as the frame grows.
    it('moves the title back by exactly its offset', () => {
      const base = titleAt(() => undefined)
      expect(titleAt((frame) => (frame.titleOffset += 0.1)).z - base.z).toBeCloseTo(0.1)
    })

    it('moves the title back by as much as the graduated band thickens', () => {
      const base = titleAt(() => undefined)
      expect(titleAt((frame) => (frame.bandWidth += 0.05)).z - base.z).toBeCloseTo(0.05)
    })

    it('moves the title back by as much as the degrees’ margin widens', () => {
      const base = titleAt(() => undefined)
      expect(titleAt((frame) => (frame.labelLaneWidth += 0.07)).z - base.z).toBeCloseTo(0.07)
    })

    it('floats the title a hair above the sheet, so the two never contend for a pixel', () => {
      const base = titleAt(() => undefined)
      // Well clear of the float32 rounding the vertex buffer adds (a few 1e-10), and far below a visible step.
      expect(base.y - base.lift).toBeGreaterThan(1e-4)
      expect(base.y - base.lift).toBeLessThan(0.01)
    })

    it('empties the scene of the frame and the rose on teardown', () => {
      const { scene, layers } = build()
      layers.rebuildFrame()
      layers.rebuildRose()
      layers.dispose()
      expect(scene.children).toHaveLength(0)
    })
  })
})

/**
 * An authored year on screen, its fills, tribe and borders laid.
 * @returns what {@link withTribe} returns, the borders built too
 */
function shown(): ReturnType<typeof build> {
  const built = withTribe()
  built.layers.rebuildBorders()
  return built
}

// ATLAS-333: the years set aside, wired on the map's own settings, relief and texture (review QUAL-003).
describe('the years set aside', () => {
  describe('happy path', () => {
    it('sets 1100 aside off the scene and puts the same layers back', () => {
      const { scene, layers } = shown()
      const before = [...scene.children]
      layers.shelveYear(1100)
      expect(layers.holdsYear(1100)).toBe(true)
      expect(layers.restoreYear(1100)).toBe(true)
      expect(scene.children).toEqual(expect.arrayContaining(before))
    })
  })

  describe('variants', () => {
    // ATLAS-396: a year aside sent to the GPU unseen, through the renderer the composition root hands in.
    it('hands the objects of 1100, aside, to the upload unseen', () => {
      const { scene, layers, uploadUnseen } = shown()
      const before = [...scene.children]
      layers.shelveYear(1100)
      const aside = before.filter((object) => !scene.children.includes(object))
      layers.uploadYear(1100)
      expect(uploadUnseen).toHaveBeenCalledWith(expect.arrayContaining(aside))
      expect(aside.length).toBeGreaterThan(0)
    })

    it('holds no year once a setting its countries are built under has moved', () => {
      const { dev, layers } = shown()
      layers.shelveYear(1100)
      dev.names.capitals = !dev.names.capitals
      expect(layers.holdsYear(1100)).toBe(false)
      expect(layers.restoreYear(1100)).toBe(false)
    })

    it('holds no year once a new texture hangs on the relief', () => {
      const { layers } = shown()
      layers.shelveYear(1100)
      layers.setTexture(new DataTexture(new Uint8Array(16), 2, 2))
      expect(layers.holdsYear(1100)).toBe(false)
    })

    it('gives the borders put back the viewport told while they were aside', () => {
      const { scene, layers } = shown()
      layers.shelveYear(1100)
      layers.setResolution(800, 600)
      layers.restoreYear(1100)
      const strokes = scene.children.flatMap((layer) =>
        layer.children.flatMap((level) => level.children)
      ) as LineSegments2[]
      const resolutions = strokes
        .map((stroke) => stroke.material.resolution)
        .filter((resolution) => resolution.x === 800 && resolution.y === 600)
      expect(resolutions.length).toBeGreaterThan(0)
    })

    // Review R1: the contribution lands beside the map, and pins only the year then shown.
    it('pins the events of a year set aside before they landed, when it comes back', () => {
      const { scene, sources, layers } = shown()
      sources.askedYear = 1100
      sources.mapDrawn = true
      const whole = scene.children.length
      layers.shelveYear(1100)
      sources.events = [BATTLE]
      layers.restoreYear(1100)
      // The year's own layers back, and its events beside them.
      expect(scene.children).toHaveLength(whole + 1)
    })

    it('pins nothing again for a year set aside with its events', () => {
      const { scene, sources, layers } = shown()
      sources.events = [BATTLE]
      sources.askedYear = 1100
      sources.mapDrawn = true
      layers.rebuildEvents()
      const before = [...scene.children]
      layers.shelveYear(1100)
      layers.restoreYear(1100)
      // The very layers that left, events included — none built a second time.
      expect(scene.children).toHaveLength(before.length)
      expect(scene.children).toEqual(expect.arrayContaining(before))
    })
  })

  // L3, L4, L5: the shelf's own suite (yearShelf.test.ts).
})

// ATLAS-333: a year's layers keep their buffers on the GPU only, once uploaded.
describe('the page’s copy of a year’s buffers', () => {
  it('is let go once the tribe is uploaded', () => {
    const { scene } = withTribe()
    const tribePositions = tribeMesh(scene)?.geometry.getAttribute('position') as
      BufferAttribute | undefined
    // What three's WebGLAttributes calls right after gl.bufferData.
    tribePositions?.onUploadCallback()
    expect(tribePositions?.array).toBeNull()
  })

  // The fills are the relief's geometry drawn again: its copy is what a click raycasts against, never let go.
  it('keeps the relief’s copy, which the fills draw on, once uploaded', () => {
    const { layers } = withTribe()
    const relief = layers.pickTarget() as Mesh
    expect(relief.geometry.getAttribute('position').array).not.toBeNull()
  })

  it('is kept while not uploaded', () => {
    const { scene } = withTribe()
    expect(tribeMesh(scene)?.geometry.getAttribute('position').array).not.toBeNull()
  })
})

/**
 * The fills' page of tiles, read from their material.
 * @param built - the map
 * @returns the page's bytes: a tile's layer plus one, `0` for a tile not held
 */
function pageOf(built: ReturnType<typeof build>): Uint8Array {
  const fill = built.scene.children.find((child) => child.renderOrder === FILL_RENDER_ORDER) as
    { material: { uniforms: { pages: { value: { image: { data: Uint8Array } } } } } } | undefined
  const data = fill?.material.uniforms.pages.value.image.data
  if (data === undefined) throw new Error('test: no fills')
  return data
}

// The farthest tiles fetched with a year are placed when its fills are built, so it is never shown without them.
describe('primeTileSeed', () => {
  describe('happy path', () => {
    it('places the farthest tile of the year’s very description when its fills are built', () => {
      const built = withTribe()
      const meta = built.sources.imageTiles
      if (meta === null) throw new Error('test: no tiles')
      built.layers.primeTileSeed({ meta, tiles: new Map([['0/0/0', STAND_IN_TILE]]) })
      built.layers.rebuildFills()
      expect(pageOf(built)[0]).toBeGreaterThan(0)
    })
  })

  describe('variants', () => {
    it('places nothing for another description: those tiles are another map’s', () => {
      const built = withTribe()
      built.layers.primeTileSeed({
        meta: tilesMeta('another map'),
        tiles: new Map([['0/0/0', STAND_IN_TILE]]),
      })
      built.layers.rebuildFills()
      expect(pageOf(built)[0]).toBe(0)
    })
  })

  describe('edge cases', () => {
    it('takes the tiles once: the next build fetches its own', () => {
      const built = withTribe()
      const meta = built.sources.imageTiles
      if (meta === null) throw new Error('test: no tiles')
      built.layers.primeTileSeed({ meta, tiles: new Map([['0/0/0', STAND_IN_TILE]]) })
      built.layers.rebuildFills()
      built.layers.rebuildFills()
      expect(pageOf(built)[0]).toBe(0)
    })
  })

  // L3, L4: N/A — a handle written and read; a tile of the wrong size is the layer's suite.
})

// The year on screen fetches the tiles under the camera, frame by frame; the years set aside fetch nothing.
describe('the image tiles followed', () => {
  it('asks the year on screen’s farthest tile at the first frame', () => {
    const built = withTribe()
    built.layers.frame(0, 100, tick())
    expect(built.tiles.load).toHaveBeenCalledWith(1100, [0, 0, 0])
  })

  // Review QUAL-005: a tile given up is told for the year it belongs to, never another map's.
  it('tells a tile given up under the year of its layer', async () => {
    const built = withTribe()
    built.tiles.load.mockImplementation(() =>
      Promise.reject(new TileLoadError('unreadable', 'not a tile'))
    )
    built.layers.frame(0, 100, tick())
    await new Promise((done) => setTimeout(done, 0))
    expect(built.tiles.giveUp).toHaveBeenCalledWith(1100, expect.any(TileLoadError))
  })

  // The tiers are the levels of detail, one each: a level added without a tier would read the wrong tier silently.
  it('has one tier a level of detail, as the shader reads them', () => {
    expect(TIER_STOPS).toHaveLength(IMAGE_TILE_TIERS)
  })

  it('asks nothing for a year set aside', () => {
    const built = withTribe()
    built.layers.shelveYear(1100)
    built.layers.frame(0, 100, tick())
    expect(built.tiles.load).not.toHaveBeenCalled()
  })

  it('frees the store every map shares with the layers', () => {
    const built = withTribe()
    let freed = 0
    built.tiles.store.tiles.addEventListener('dispose', () => {
      freed += 1
    })
    built.layers.dispose()
    expect(freed).toBe(1)
  })
})

// ATLAS-333: tribes measured in the worker are laid as they came — the key built on receipt is the layer's own.
describe('primeTribeCut', () => {
  describe('happy path', () => {
    it('lays the patches it was handed for the year in the sources, measuring nothing', () => {
      const built = withTribe()
      const segX = built.dev.relief.segments
      const segY = Math.max(1, Math.round(segX / (META.width / META.height)))
      const measured = vi.spyOn(patchModule, 'tribePatches')
      built.layers.primeTribeCut(
        { segX, segY },
        { patches: [], settings: tribeCutSettings(built.dev) }
      )
      built.layers.rebuildFills()
      expect(measured).not.toHaveBeenCalled()
    })
  })

  describe('variants', () => {
    it('measures again once the tribes it was handed for are no longer the sources’', () => {
      const built = withTribe()
      const segX = built.dev.relief.segments
      const segY = Math.max(1, Math.round(segX / (META.width / META.height)))
      built.layers.primeTribeCut(
        { segX, segY },
        { patches: [], settings: tribeCutSettings(built.dev) }
      )
      built.sources.tribes = [...built.sources.tribes]
      const measured = vi.spyOn(patchModule, 'tribePatches')
      built.layers.rebuildFills()
      expect(measured).toHaveBeenCalledOnce()
    })

    // Review R2: the mode lays the fills again, not the year — it can move while the worker measures.
    it('measures again when the spill they were measured with is no longer the panel’s', () => {
      const built = withTribe()
      const segX = built.dev.relief.segments
      const segY = Math.max(1, Math.round(segX / (META.width / META.height)))
      built.dev.tribes.mode = 'outset'
      const settings = tribeCutSettings(built.dev)
      built.dev.tribes.mode = 'band'
      built.layers.primeTribeCut({ segX, segY }, { patches: [], settings })
      const measured = vi.spyOn(patchModule, 'tribePatches')
      built.layers.rebuildFills()
      expect(measured).toHaveBeenCalledOnce()
    })
  })

  describe('edge cases', () => {
    // Review R5: a year with no frame draws no tribe, so nothing handed is kept for it.
    it('keeps nothing handed for a year with no frame', () => {
      const built = withTribe()
      const segX = built.dev.relief.segments
      const segY = Math.max(1, Math.round(segX / (META.width / META.height)))
      const year = built.sources.regionSet
      // New tribes, so the build made by `withTribe` no longer holds and only a prime could spare the measure.
      built.sources.tribes = [...built.sources.tribes]
      built.sources.regionSet = REGIONS
      built.layers.primeTribeCut(
        { segX, segY },
        { patches: [], settings: tribeCutSettings(built.dev) }
      )
      built.sources.regionSet = year
      const measured = vi.spyOn(patchModule, 'tribePatches')
      built.layers.rebuildFills()
      expect(measured).toHaveBeenCalledOnce()
    })
  })

  // L3, L4: N/A — a handle written, read by the tribes' own suite.
})

// ATLAS-399: the overlaps hatched with the fills and the tribes, on the same relief, and cleared with them.
/** A piece of common ground in the fixture's frame, red and blue in turn. */
const HATCH = {
  bandDepth: 0,
  territories: ['a', 'b'],
  colours: [
    { r: 255, g: 0, b: 0 },
    { r: 0, g: 0, b: 255 },
  ],
  rings: [TRIBE_RING],
}

/**
 * The hatch mesh in a scene, found by its draw order.
 * @param scene - the scene
 * @returns the mesh, or `undefined` when none is drawn
 */
function hatchMesh(scene: Scene): { scale: { y: number } } | undefined {
  return scene.children.find((child) => child.renderOrder === HATCH_RENDER_ORDER)
}

describe('the hatches', () => {
  describe('happy path', () => {
    it('hatches the year’s overlaps over the fills, scaled with the relief', () => {
      const built = withTribe()
      built.sources.hatches = [HATCH]
      built.layers.rebuildFills()
      const reliefScale = built.scene.children.find((child) => child.renderOrder === 0)?.scale.y
      expect([hatchMesh(built.scene) !== undefined, hatchMesh(built.scene)?.scale.y]).toEqual([
        true,
        reliefScale,
      ])
    })
  })

  describe('variants', () => {
    it('draws the hatches once, however many times the fills are rebuilt', () => {
      const built = withTribe()
      built.sources.hatches = [HATCH]
      built.layers.rebuildFills()
      built.layers.rebuildFills()
      expect(
        built.scene.children.filter((child) => child.renderOrder === HATCH_RENDER_ORDER)
      ).toHaveLength(1)
    })
  })

  // L3, L4: N/A — the arrays and the layer are core's and the layer's suites'.

  describe('edge cases', () => {
    it('draws no hatch for a year without an overlap', () => {
      expect(hatchMesh(withTribe().scene)).toBeUndefined()
    })

    it('composites onto a freshly baked terrain, which needs no rebuild', () => {
      const built = withTribe()
      built.sources.hatches = [HATCH]
      built.layers.rebuildFills()
      const baked = new DataTexture(new Uint8Array(16), 2, 2)
      built.layers.setTexture(baked)
      const mesh = built.scene.children.find(
        (child) => child.renderOrder === HATCH_RENDER_ORDER
      ) as unknown as
        { material: { uniforms: Record<string, { value: unknown } | undefined> } } | undefined
      expect(mesh?.material.uniforms.map?.value).toBe(baked)
    })

    it('clears the hatches when the overlaps are gone', () => {
      const built = withTribe()
      built.sources.hatches = [HATCH]
      built.layers.rebuildFills()
      built.sources.hatches = []
      built.layers.rebuildFills()
      expect(hatchMesh(built.scene)).toBeUndefined()
    })
  })
})

/**
 * The layers' handles with events or not, a banner up or not.
 * @param over - the events' handle and whether the banner stands
 * @param over.events - whether the year has events
 * @param over.banner - `true` up, `false` down, `null` no banner layer
 * @returns the handles
 */
const handlesWith = (over: { events: boolean; banner: boolean | null }): LayerHandles =>
  ({
    events: over.events ? {} : null,
    banner: over.banner === null ? null : { object: { visible: over.banner } },
  }) as unknown as LayerHandles

// ATLAS-304, review QUAL-002: what keeps the map drawn at every frame — and, as much, what does not.
describe('layersAnimating', () => {
  it('animates close up when the year has events: the 3D icons sway', () => {
    expect(layersAnimating(handlesWith({ events: true, banner: false }), 0.9)).toBe(true)
  })

  it('stands still from afar, where the icons are flat drawings', () => {
    expect(layersAnimating(handlesWith({ events: true, banner: false }), 0.5)).toBe(false)
  })

  it('stands still close up with no events, and with no layer at all', () => {
    expect(layersAnimating(handlesWith({ events: false, banner: null }), 0.95)).toBe(false)
  })

  it('animates while the territory’s banner stands, at any zoom', () => {
    expect(layersAnimating(handlesWith({ events: false, banner: true }), 0)).toBe(true)
  })
})
