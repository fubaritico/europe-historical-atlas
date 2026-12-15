import { DataTexture } from 'three'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { DEFAULT_TERRAIN_OPTIONS } from '@europe-historical-atlas/core/pipeline/terrainCompose'

import { COMPUTE_PHASE_MESSAGES } from '../computeLabels'
import { FR, asMock, build, deferred, fakeAssets } from '../testing/pipelineStubs'

import { bakesAsBuilt } from './bareTerrain'

import type { BareTerrainSource } from '../bareTerrainSource'
import type { Texture } from 'three'

/**
 * A decoded picture, its `close` watched — jsdom has no `createImageBitmap`.
 * @returns the stand-in
 */
function picture(): ImageBitmap {
  return { width: 4, height: 2, close: vi.fn() }
}

/**
 * The watched `close` of a stand-in picture.
 * @param image - the stand-in
 * @returns its `close`
 */
const closeOf = (image: ImageBitmap): ReturnType<typeof vi.fn> =>
  (image as unknown as { close: ReturnType<typeof vi.fn> }).close

/**
 * The build's picture as a source.
 * @param load - what reading it gives
 * @returns the source
 */
function shipped(load: () => Promise<ImageBitmap | null>): { bareTerrain: BareTerrainSource } {
  return { bareTerrain: { load } }
}

/**
 * The first texture the startup hung on the relief.
 * @param setTexture - the layers' `setTexture`
 * @returns that texture
 */
function firstTexture(setTexture: unknown): Texture {
  return (asMock(setTexture).mock.calls[0] as [Texture])[0]
}

afterEach(() => {
  vi.restoreAllMocks()
})

describe('bakesAsBuilt', () => {
  describe('happy path', () => {
    it('holds for the defaults the build baked under', () => {
      expect(bakesAsBuilt({ ...DEFAULT_TERRAIN_OPTIONS })).toBe(true)
    })
  })

  describe('variants', () => {
    it('fails for a setting that changes the bare terrain', () => {
      expect(
        bakesAsBuilt({ ...DEFAULT_TERRAIN_OPTIONS, grain: DEFAULT_TERRAIN_OPTIONS.grain + 0.1 })
      ).toBe(false)
      expect(bakesAsBuilt({ ...DEFAULT_TERRAIN_OPTIONS, supersample: 1 })).toBe(false)
    })

    it('holds when only the tint by a grid moved: without a grid it changes no pixel', () => {
      expect(bakesAsBuilt({ ...DEFAULT_TERRAIN_OPTIONS, politicalStrength: 0 })).toBe(true)
      expect(bakesAsBuilt({ ...DEFAULT_TERRAIN_OPTIONS, politicalMode: 'multiply' })).toBe(true)
    })
  })

  // L3, L4, L5: N/A — a comparison of two settled objects.
})

/**
 * Wait until the startup has reached the texture step, its ticket taken.
 * @param report - the bar's `report`
 */
async function atTheTextureStep(report: unknown): Promise<void> {
  const label = FR(COMPUTE_PHASE_MESSAGES.bake)
  await vi.waitFor(() => {
    expect(asMock(report).mock.calls.some((call) => call[1] === label)).toBe(true)
  })
}

describe('layBareTerrain, at the startup', () => {
  describe('happy path', () => {
    it("hangs the build's picture on the relief rather than baking one", async () => {
      const image = picture()
      const { deps, pipeline } = build({
        assets: fakeAssets(shipped(() => Promise.resolve(image))),
      })
      await pipeline.start()
      const texture = firstTexture(deps.layers.setTexture)
      expect(texture).not.toBeInstanceOf(DataTexture)
      expect(texture.image).toBe(image)
    })
  })

  describe('variants', () => {
    it('bakes in the compute when the site has no picture, as on the dev server', async () => {
      const { deps, pipeline } = build({ assets: fakeAssets(shipped(() => Promise.resolve(null))) })
      await pipeline.start()
      expect(firstTexture(deps.layers.setTexture)).toBeInstanceOf(DataTexture)
    })

    it('bakes in the compute when a texture setting moved, and lets the picture go', async () => {
      const image = picture()
      const { deps, dev, pipeline } = build({
        assets: fakeAssets(shipped(() => Promise.resolve(image))),
      })
      dev.texture.grain = DEFAULT_TERRAIN_OPTIONS.grain + 0.1
      await pipeline.start()
      expect(firstTexture(deps.layers.setTexture)).toBeInstanceOf(DataTexture)
      expect(closeOf(image)).toHaveBeenCalledOnce()
    })
  })

  describe('managed errors', () => {
    it('bakes in the compute when the picture does not come, and says so in the console', async () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
      const { deps, pipeline } = build({
        assets: fakeAssets(shipped(() => Promise.reject(new TypeError('Failed to fetch')))),
      })
      await pipeline.start()
      expect(firstTexture(deps.layers.setTexture)).toBeInstanceOf(DataTexture)
      expect(warn).toHaveBeenCalledWith(
        '[atlas] the bare terrain baked by the build did not come — baked here instead',
        expect.any(TypeError)
      )
    })
  })

  describe('edge cases', () => {
    it('bakes in the compute when the land mask failed: the coast is then on the elevation, not the build', async () => {
      vi.spyOn(console, 'error').mockImplementation(() => undefined)
      const image = picture()
      const { deps, pipeline } = build({
        assets: fakeAssets({
          ...shipped(() => Promise.resolve(image)),
          landMask: { load: () => Promise.reject(new Error('404')) },
        }),
      })
      await pipeline.start()
      expect(firstTexture(deps.layers.setTexture)).toBeInstanceOf(DataTexture)
      expect(closeOf(image)).toHaveBeenCalledOnce()
    })
  })

  describe('while the picture is read', () => {
    it('gives way to a bake asked meanwhile, letting the picture go', async () => {
      const image = picture()
      const reading = deferred<ImageBitmap | null>()
      const { deps, pipeline } = build({ assets: fakeAssets(shipped(() => reading.promise)) })
      const started = pipeline.start()
      await atTheTextureStep(deps.ui.progress.report)
      const panel = pipeline.rebuildTexture()
      reading.resolve(image)
      await Promise.all([started, panel])
      const laid = asMock(deps.layers.setTexture).mock.calls.map((call) => call[0] as Texture)
      expect(laid.some((texture) => texture.image === image)).toBe(false)
      expect(laid.every((texture) => texture instanceof DataTexture)).toBe(true)
      expect(closeOf(image)).toHaveBeenCalledOnce()
    })

    it('lays nothing and lets the picture go once the map is torn down', async () => {
      const image = picture()
      const reading = deferred<ImageBitmap | null>()
      let disposed = false
      const { deps, pipeline } = build({
        assets: fakeAssets(shipped(() => reading.promise)),
        isDisposed: () => disposed,
      })
      const started = pipeline.start()
      await atTheTextureStep(deps.ui.progress.report)
      disposed = true
      reading.resolve(image)
      await started
      expect(deps.layers.setTexture).not.toHaveBeenCalled()
      expect(closeOf(image)).toHaveBeenCalledOnce()
    })

    it('lets the picture go when the relief does not come', async () => {
      vi.spyOn(console, 'error').mockImplementation(() => undefined)
      const image = picture()
      const { deps, pipeline } = build({
        assets: fakeAssets({
          ...shipped(() => Promise.resolve(image)),
          heightmap: { load: () => Promise.reject(new Error('404')) },
        }),
      })
      await pipeline.start()
      await vi.waitFor(() => {
        expect(closeOf(image)).toHaveBeenCalledOnce()
      })
      expect(deps.layers.setTexture).not.toHaveBeenCalled()
    })
  })

  // L4: N/A — a picture that cannot be read is the source's rejection, met above.
})
