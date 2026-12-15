import { afterEach, describe, expect, it, vi } from 'vitest'

import { build, fakeAssets } from '../testing/pipelineStubs'

import { bringTheCoast } from './coast'

import type { CoastFileSource } from '../coastFileSource'
import type { PipelineContext } from '../pipelineContext'
import type { CoastlineSegment } from '@europe-historical-atlas/core/data/coastlineSource'

/** A coast standing for the build's: one segment. */
const SHIPPED: CoastlineSegment[] = [
  [
    { u: 0, v: 0 },
    { u: 0.5, v: 0 },
  ],
]

/**
 * The build's coast as a source.
 * @param load - what reading it gives
 * @returns the source
 */
function shipped(load: () => Promise<CoastlineSegment[] | null>): { coast: CoastFileSource } {
  return { coast: { load } }
}

/**
 * The little of the pipeline's world the coast reads: the mask, the coast held, the compute's trace.
 * @param traceCoast - the compute's trace
 * @param isDisposed - whether the map is torn down
 * @returns the context
 */
function contextWith(
  traceCoast: () => Promise<Uint8Array>,
  isDisposed: () => boolean = () => false
): PipelineContext {
  return {
    sources: { landMask: {}, maskCoast: null },
    box: { compute: { traceCoast } },
    isDisposed,
  } as unknown as PipelineContext
}

afterEach(() => {
  vi.restoreAllMocks()
})

describe('bringTheCoast, at the startup', () => {
  describe('happy path', () => {
    it("holds the build's coast, traced by nobody here", async () => {
      const { deps, pipeline } = build({
        assets: fakeAssets(shipped(() => Promise.resolve(SHIPPED))),
      })
      await pipeline.start()
      expect(deps.sources.maskCoast).toBe(SHIPPED)
    })
  })

  describe('variants', () => {
    it('holds the compute’s trace when the site has no file, as on the dev server', async () => {
      const { deps, pipeline } = build()
      await pipeline.start()
      const coast = deps.sources.maskCoast
      expect(coast).not.toBeNull()
      expect(coast?.length).toBeGreaterThan(0)
    })

    it('holds nothing when the mask failed: the coast follows the elevation, traced on the page', async () => {
      vi.spyOn(console, 'error').mockImplementation(() => undefined)
      const { deps, pipeline } = build({
        assets: fakeAssets({
          ...shipped(() => Promise.resolve(SHIPPED)),
          landMask: { load: () => Promise.reject(new Error('404')) },
        }),
      })
      await pipeline.start()
      expect(deps.sources.maskCoast).toBeNull()
    })
  })

  describe('managed errors', () => {
    it('has the compute trace it when the file does not come, said in the console', async () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
      const { deps, pipeline } = build({
        assets: fakeAssets(shipped(() => Promise.reject(new TypeError('Failed to fetch')))),
      })
      await pipeline.start()
      expect(deps.sources.maskCoast?.length).toBeGreaterThan(0)
      expect(warn).toHaveBeenCalledWith(
        '[atlas] the coast traced by the build did not come — traced in the worker instead',
        expect.any(TypeError)
      )
    })
  })

  describe('unmanaged errors', () => {
    it('leaves the coast to the page when the worker fails too, said in the console', async () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
      const context = contextWith(() => Promise.reject(new Error('worker gone')))
      await bringTheCoast(context, Promise.resolve(null))
      expect(context.sources.maskCoast).toBeNull()
      expect(warn).toHaveBeenCalledWith(
        '[atlas] the worker could not trace the coast — traced on the page instead',
        expect.any(Error)
      )
    })
  })

  describe('edge cases', () => {
    it('holds nothing once the map is torn down while the file is read', async () => {
      let disposed = false
      const traceCoast = vi.fn(() => Promise.reject(new Error('not asked')))
      const context = contextWith(traceCoast, () => disposed)
      const reading = bringTheCoast(
        context,
        Promise.resolve().then(() => {
          disposed = true
          return SHIPPED
        })
      )
      await reading
      expect(context.sources.maskCoast).toBeNull()
      expect(traceCoast).not.toHaveBeenCalled()
    })
  })

  // L4, L5: the compute's refusal without a mask is core's (inlineCompute.test.ts); the page's own trace is the
  // coast layer's (`waters/mapCoastLayer`).
})
