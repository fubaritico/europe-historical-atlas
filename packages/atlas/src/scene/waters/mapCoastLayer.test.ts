import { Group, Scene } from 'three'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { createMaskCoastlineSource } from '@europe-historical-atlas/core/data/coastlineSource'
import { createHeightmap } from '@europe-historical-atlas/core/data/heightmap'
import { createLandMask } from '@europe-historical-atlas/core/data/landMask'

import { createLineLayer } from '../lines/lineLayer'

import { rebuildCoastline } from './mapCoastLayer'

import type { LayerContext } from '../layers/layerContext'
import type { CoastlineSegment } from '@europe-historical-atlas/core/data/coastlineSource'
import type { LandMask } from '@europe-historical-atlas/core/data/landMask'

vi.mock('../lines/lineLayer', () => ({
  createLineLayer: vi.fn(() => ({ object: new Group(), dispose: vi.fn() })),
}))

const BBOX = { west: 0, south: 0, east: 1, north: 1 }

/** An island of four cells in a sea of eight by eight. */
const ISLAND: LandMask = createLandMask(
  { width: 8, height: 8, scale: 1, bbox: BBOX, source: 'test' },
  (col, row) => col >= 3 && col <= 4 && row >= 3 && row <= 4
)

/** A relief of eight by eight, all of it above the sea. */
const RELIEF = createHeightmap(
  { width: 8, height: 8, zoom: 5, bbox: BBOX, min: 0, max: 500, encoding: 'int16-le-metres' },
  new Int16Array(64).fill(500)
)

/** A coast standing for the one the build or the worker traced. */
const BROUGHT: CoastlineSegment[] = [
  [
    { u: 0, v: 0 },
    { u: 0.5, v: 0 },
  ],
]

/**
 * A context with just what the coast reads: the relief, the mask and its coast, the frontier's ink.
 * @param landMask - the land mask, `null` when it failed
 * @param maskCoast - the mask's coast brought at the startup, `null` when none came
 * @returns the context
 */
function contextFor(landMask: LandMask | null, maskCoast: CoastlineSegment[] | null): LayerContext {
  return {
    scene: new Scene(),
    sources: { heightmap: RELIEF, landMask, maskCoast },
    handles: { coastline: null },
    projection: { shore: (u: number, v: number) => [u, 0, v] },
    dev: {
      coast: { depthBias: 0 },
      texture: { seaLevel: 0 },
      political: { frontierColor: '#000000', frontierOpacity: 1, frontierWidth: 1 },
    },
  } as unknown as LayerContext
}

/**
 * The segments the coast was drawn from.
 * @returns those of the last line layer made
 */
function drawn(): readonly CoastlineSegment[] {
  const calls = vi.mocked(createLineLayer).mock.calls
  return calls.at(-1)?.[0] ?? []
}

afterEach(() => {
  vi.mocked(createLineLayer).mockClear()
})

describe('rebuildCoastline', () => {
  describe('happy path', () => {
    it('draws the coast brought at the startup, tracing nothing', () => {
      rebuildCoastline(contextFor(ISLAND, BROUGHT))
      expect(drawn()).toBe(BROUGHT)
    })
  })

  describe('variants', () => {
    it('traces the mask itself when no coast was brought', () => {
      rebuildCoastline(contextFor(ISLAND, null))
      expect(drawn()).toEqual(createMaskCoastlineSource(ISLAND).load())
    })

    it('traces the elevation when the mask failed, whatever coast is held', () => {
      rebuildCoastline(contextFor(null, BROUGHT))
      expect(drawn()).not.toBe(BROUGHT)
    })
  })

  describe('edge cases', () => {
    it('draws nothing before the relief has come', () => {
      const context = contextFor(ISLAND, BROUGHT)
      ;(context.sources as { heightmap: unknown }).heightmap = null
      rebuildCoastline(context)
      expect(createLineLayer).not.toHaveBeenCalled()
    })
  })

  // L3, L4: N/A — the coast's file and the worker's trace are the startup's (`loading/stages/coast`).
})
