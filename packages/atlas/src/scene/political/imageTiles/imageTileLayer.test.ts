import { DataTexture, PlaneGeometry } from 'three'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { createHeightmap } from '@europe-historical-atlas/core/data/heightmap'
import { createElevationLandMask } from '@europe-historical-atlas/core/data/landMask'

import { createLandTextures } from '../../relief/landTextures'
import { FILL_RENDER_ORDER } from '../tintOnRelief'

import { createImageTileLayer, tintTexture } from './imageTileLayer'
import { STAND_IN_TILE, STAND_IN_TILE_PX, recordingUpload, tilesMeta } from './testing/tileStandIns'
import { createTileStore } from './tileCache'
import { TileLoadError } from './tileFetcher'

import type { ImageTileLayerDeps } from './imageTileLayer'
import type { TileImage } from './tileCache'
import type { TileAt, TileView } from './tileFrame'
import type { Mock } from 'vitest'

/** Land everywhere, two by two. */
const LAND = createLandTextures(
  createElevationLandMask(
    createHeightmap(
      {
        width: 2,
        height: 2,
        zoom: 5,
        bbox: { west: 0, south: 0, east: 1, north: 1 },
        min: 0,
        max: 10,
        encoding: 'int16-le-metres',
      },
      Int16Array.of(5, 5, 5, 5)
    ),
    0
  )
)

/** The whole map framed, the camera over its middle. */
const WHOLE: TileView = {
  rect: { u0: 0, v0: 0, u1: 1, v1: 1 },
  eye: [0, 1, 0],
  focalPx: 1000,
  plane: { width: 1, depth: 1 },
}

/**
 * The layer's collaborators, a tile's fetch driven by the test.
 * @param load - how a tile is fetched; never by default
 * @returns the collaborators
 */
function deps(
  load: (at: TileAt) => Promise<TileImage> = () => new Promise(() => undefined)
): ImageTileLayerDeps & {
  landed: Mock<() => void>
  giveUp: Mock<(error: TileLoadError) => void>
} {
  return {
    geometry: new PlaneGeometry(1, 1),
    meta: tilesMeta('k'),
    store: createTileStore({ tilePx: STAND_IN_TILE_PX, capacity: 4, upload: recordingUpload() }),
    tints: { levels: [[{ r: 200, g: 40, b: 10 }]], depths: [0] },
    tint: {
      map: new DataTexture(new Uint8Array(4), 1, 1),
      mode: 'overlay',
      strength: 1,
      land: LAND,
    },
    plane: [1, 1],
    stops: [0, 0.45, 0.65, 0.8],
    load,
    landed: vi.fn<() => void>(),
    giveUp: vi.fn<(error: TileLoadError) => void>(),
    now: () => 0,
    frameTiles: 8,
  }
}

/**
 * Let the promises settle.
 * @returns once they have
 */
const settle = (): Promise<void> => new Promise((done) => setTimeout(done, 0))

/**
 * A uniform's value.
 * @param layer - the layer
 * @param name - the uniform
 * @returns its value
 */
function uniform(layer: ReturnType<typeof createImageTileLayer>, name: string): unknown {
  return layer.object.material.uniforms[name]?.value
}

beforeEach(() => {
  vi.spyOn(console, 'warn').mockImplementation(() => undefined)
  vi.spyOn(console, 'error').mockImplementation(() => undefined)
})

/**
 * A pyramid whose every tile is painted, so the camera alone decides which it wants.
 * @returns the description
 */
function paintedMeta() {
  const meta = tilesMeta('k')
  return {
    ...meta,
    cellU: 1 / 256,
    cellV: 1 / 256,
    tiers: meta.tiers.map((tier) => {
      const side = 256 / tier.tileCells
      return { ...tier, tilesX: side, tilesY: side, held: [...Array(side * side).keys()] }
    }),
  }
}

afterEach(() => {
  vi.restoreAllMocks()
})

describe('createImageTileLayer', () => {
  describe('happy path', () => {
    it('draws the relief’s very geometry, in the fills’ order, holding no tile yet', () => {
      const made = deps()
      const layer = createImageTileLayer(made)
      expect([layer.object.geometry, layer.object.renderOrder]).toEqual([
        made.geometry,
        FILL_RENDER_ORDER,
      ])
      expect(
        made.store.openPage(made.meta.tiers).pages.image.data?.some((byte) => byte !== 0)
      ).toBe(false)
    })

    it('fetches the farthest tile when the camera looks, places it, and asks for a frame', async () => {
      const made = deps(() => Promise.resolve(STAND_IN_TILE))
      const layer = createImageTileLayer(made)
      layer.follow(WHOLE, 0, 0, true)
      await settle()
      const page = uniform(layer, 'pages') as DataTexture
      expect([page.image.data?.[0], made.landed.mock.calls.length]).toEqual([1, 1])
    })
  })

  describe('variants', () => {
    it('reads the tier the zoom stands at', () => {
      const layer = createImageTileLayer(deps())
      layer.follow(WHOLE, 0.7, 0, true)
      expect(uniform(layer, 'tier')).toBe(2)
    })

    it('fetches no more tiles in frame than its budget', () => {
      // Every tile painted, the camera close: the budget alone stops the splitting.
      const painted = paintedMeta()
      const close = { ...WHOLE, focalPx: 1e6 }
      const fetched = (frameTiles: number): number => {
        const load = vi.fn<(at: TileAt) => Promise<TileImage>>(() => new Promise(() => undefined))
        createImageTileLayer({ ...deps(load), meta: painted, frameTiles }).follow(close, 1, 0, true)
        return load.mock.calls.length
      }
      // A budget of one: the farthest tile alone; of four: the four of the tier below as well — fewer than are
      // fetched at once (`TILES_IN_FLIGHT`).
      expect([fetched(1), fetched(4)]).toEqual([1, 5])
    })

    it('sets the level of homage and the blend without a rebuild', () => {
      const layer = createImageTileLayer(deps())
      layer.setDetail(1.5)
      layer.setLook('multiply', 0.5)
      expect([uniform(layer, 'detail'), uniform(layer, 'strength')]).toEqual([1.5, 0.5])
    })

    it('places a tile fetched before it was built at once', () => {
      const layer = createImageTileLayer(deps())
      layer.seed([0, 0, 0], STAND_IN_TILE)
      expect((uniform(layer, 'pages') as DataTexture).image.data?.[0]).toBe(1)
    })

    // ATLAS-640: a map kept ready fetches its tiles in frame too, no more than the store has room for at its rank.
    it('fetches for a map kept ready no more tiles than it could place, and says how many it lacks', () => {
      const load = vi.fn<(at: TileAt) => Promise<TileImage>>(() => new Promise(() => undefined))
      const made = deps(load)
      const store = createTileStore({
        tilePx: STAND_IN_TILE_PX,
        capacity: 1,
        upload: recordingUpload(),
      })
      const shown = store.openPage(made.meta.tiers)
      shown.place('0/0/0', STAND_IN_TILE)
      const ahead = createImageTileLayer({ ...made, store })
      // Its one tile is the farthest's, and the one layer holds the shown map's net: no room, nothing fetched.
      expect([ahead.follow(WHOLE, 0, 1, true), load.mock.calls.length]).toEqual([1, 0])
      shown.close()
      expect([ahead.follow(WHOLE, 0, 1, true), load.mock.calls.length]).toEqual([1, 1])
    })

    // Copilot's review of PR #7: a tile in flight holds its place — with one place free and one tile coming, a map
    // kept ready asks for no other, which would be decoded only to be closed.
    it('counts the tiles in flight of a map kept ready against its room', () => {
      const load = vi.fn<(at: TileAt) => Promise<TileImage>>(() => new Promise(() => undefined))
      const store = createTileStore({
        tilePx: STAND_IN_TILE_PX,
        capacity: 2,
        upload: recordingUpload(),
      })
      const ahead = createImageTileLayer({
        ...deps(load),
        meta: paintedMeta(),
        frameTiles: 4,
        store,
      })
      // The farthest tile held, one place left; the camera over one corner, then over the opposite one — the tiles
      // wanted reordered, the first still coming.
      ahead.seed([0, 0, 0], STAND_IN_TILE)
      ahead.follow({ ...WHOLE, eye: [-0.5, 0.05, -0.5], focalPx: 1e6 }, 1, 1, true)
      const first = load.mock.calls.map(([at]) => at)
      ahead.follow({ ...WHOLE, eye: [0.5, 0.05, 0.5], focalPx: 1e6 }, 1, 1, true)
      expect([first.length, load.mock.calls.length]).toEqual([1, 1])
    })

    // Review QUAL-002: a map kept ready waiting its turn fetches nothing, yet its rank and frame are told the store.
    it('fetches nothing for a map waiting its turn, and tells the store its frame all the same', () => {
      const load = vi.fn<(at: TileAt) => Promise<TileImage>>(() => new Promise(() => undefined))
      const store = createTileStore({
        tilePx: STAND_IN_TILE_PX,
        capacity: 2,
        upload: recordingUpload(),
      })
      const made = { ...deps(load), meta: paintedMeta(), frameTiles: 4, store }
      const ahead = createImageTileLayer(made)
      ahead.seed([1, 0, 0], STAND_IN_TILE)
      ahead.follow({ ...WHOLE, focalPx: 1e6 }, 1, 1, false)
      // A free layer it does not take; its tile in frame is kept from a page ranked after it, told its frame.
      const far = store.openPage(made.meta.tiers)
      far.follow(new Set(), 2)
      expect([load.mock.calls.length, far.room()]).toEqual([0, 1])
    })

    it('says the year whole where the camera looks once its tiles are held', async () => {
      const layer = createImageTileLayer(deps(() => Promise.resolve(STAND_IN_TILE)))
      expect(layer.follow(WHOLE, 0, 0, true)).toBe(1)
      await settle()
      expect(layer.follow(WHOLE, 0, 0, true)).toBe(0)
    })

    it('paints a sovereign’s row and leaves a territory not painted at a level transparent', () => {
      const texture = tintTexture({ levels: [[{ r: 1, g: 2, b: 3 }, null]], depths: [0, 1] })
      expect(Array.from(texture.image.data ?? [])).toEqual([
        1, 2, 3, 255, 0, 0, 0, 0, 255, 0, 0, 0, 0, 0, 0, 0,
      ])
    })
  })

  describe('managed errors', () => {
    // The dev, 2026-12-14: a tile given up is said to the reader, once a year's layer.
    it('tells a tile given up once, however many are', async () => {
      const made = deps(() => Promise.reject(new TileLoadError('unreadable', 'not a tile')))
      const layer = createImageTileLayer({
        ...made,
        meta: {
          ...tilesMeta('k'),
          tiers: tilesMeta('k').tiers.map((tier) => ({ ...tier, held: [0] })),
        },
      })
      layer.follow(WHOLE, 1, 0, true)
      await settle()
      expect(made.giveUp).toHaveBeenCalledTimes(1)
    })

    // Review ARCH-003: a tile that will never come is not missing — counted, it would hold every farther map back.
    it('counts no tile given up among those the year lacks', async () => {
      const made = deps(() => Promise.reject(new TileLoadError('unreadable', 'not a tile')))
      const layer = createImageTileLayer(made)
      expect(layer.follow(WHOLE, 0, 0, true)).toBe(1)
      await settle()
      expect(layer.follow(WHOLE, 0, 0, true)).toBe(0)
    })
  })

  // Review QUAL-001: no room in the store is said once a layer, never at every frame, and asks for no frame.
  it('says once that the store has no room, and asks for no frame for a tile it could not place', async () => {
    const made = deps(() => Promise.resolve(STAND_IN_TILE))
    const store = createTileStore({
      tilePx: STAND_IN_TILE_PX,
      capacity: 1,
      upload: recordingUpload(),
    })
    const other = store.openPage(made.meta.tiers)
    other.place('0/0/0', STAND_IN_TILE)
    const layer = createImageTileLayer({ ...made, store })
    layer.follow(WHOLE, 0, 0, true)
    await settle()
    layer.seed([0, 0, 0], STAND_IN_TILE)
    expect([made.landed.mock.calls.length, vi.mocked(console.warn).mock.calls.length]).toEqual([
      0, 1,
    ])
  })

  describe('unmanaged errors', () => {
    it('refuses a pyramid of another number of tiers than the shader reads', () => {
      const meta = tilesMeta('k')
      expect(() =>
        createImageTileLayer({ ...deps(), meta: { ...meta, tiers: meta.tiers.slice(1) } })
      ).toThrow('3 tiers')
    })

    it('refuses tiles of another size than the store’s', () => {
      expect(() => createImageTileLayer({ ...deps(), meta: tilesMeta('k', 8) })).toThrow('px')
    })
  })

  describe('edge cases', () => {
    it('frees its material, its tints and its page, never the relief’s geometry', () => {
      const made = deps()
      const layer = createImageTileLayer(made)
      const freed: string[] = []
      made.geometry.addEventListener('dispose', () => freed.push('geometry'))
      layer.object.material.addEventListener('dispose', () => freed.push('material'))
      ;(uniform(layer, 'tints') as DataTexture).addEventListener('dispose', () =>
        freed.push('tints')
      )
      ;(uniform(layer, 'pages') as DataTexture).addEventListener('dispose', () =>
        freed.push('page')
      )
      layer.dispose()
      expect(freed.sort()).toEqual(['material', 'page', 'tints'])
    })

    it('drops a tile that comes after it was freed', async () => {
      let resolve: (image: TileImage) => void = () => undefined
      const made = deps(
        () =>
          new Promise((done) => {
            resolve = done
          })
      )
      const layer = createImageTileLayer(made)
      layer.follow(WHOLE, 0, 0, true)
      layer.dispose()
      resolve(STAND_IN_TILE)
      await settle()
      expect(made.landed).not.toHaveBeenCalled()
    })
  })
})
