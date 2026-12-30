import { Mesh, Quaternion, Scene, Vector3 } from 'three'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { createBannerLayer } from './mapBannerLayer'
import { franceYear } from './testing/franceYear'
import { recordingCanvas } from './testing/recordingCanvas'

import type { BannerLayerDeps } from './mapBannerLayer'
import type { Heightmap } from '@europe-historical-atlas/core/data/heightmap'
import type { RegionSet } from '@europe-historical-atlas/core/data/regionSource'
import type { MeshStandardMaterial } from 'three'

const BLUE = { r: 5, g: 93, b: 217 }
const GREEN = { r: 89, g: 192, b: 102 }

/**
 * The layer over the year, its sources a literal, on two scenes of its own.
 * @param regionSet - the year, or none
 * @param idle - the idle moments: none run unless a test hands its own queue
 * @returns the layer, its sources, its scenes, and the texts its banner wrote
 */
function setup(
  regionSet: RegionSet | null = franceYear(),
  idle: BannerLayerDeps['idle'] = () => undefined
): {
  layer: ReturnType<typeof createBannerLayer>
  sources: BannerLayerDeps['sources']
  scenes: { overlay: Scene; map: Scene }
  written: ReturnType<typeof recordingCanvas>['written']
} {
  const { makeCanvas, written } = recordingCanvas()
  const sources: BannerLayerDeps['sources'] = {
    regionSet,
    // From afar both wear France's blue; close up Aquitaine its own green.
    tintLevels: [
      [BLUE, BLUE],
      [BLUE, GREEN],
    ],
    heightmap: { meta: { width: 100, height: 100 } } as unknown as Heightmap,
    territories: [],
  }
  const scenes = { overlay: new Scene(), map: new Scene() }
  const layer = createBannerLayer({
    sources,
    locale: 'fr',
    projection: {
      draped: (u, v) => [u * 10, 0.2, v * 10],
      toWorld: (u, v) => [u * 10, 0, v * 10],
    },
    makeCanvas,
    pixelRatio: () => 2,
    idle,
    scenes,
  })
  return { layer, sources, scenes, written }
}

/**
 * The colours of the banner's cloth and metal as shown.
 * @param layer - the layer
 * @returns every mesh's colour, as hex
 */
function colours(layer: ReturnType<typeof createBannerLayer>): string[] {
  const found: string[] = []
  layer.object.traverse((child) => {
    if (child instanceof Mesh)
      found.push((child.material as MeshStandardMaterial).color.getHexString())
  })
  return found
}

/**
 * Where the banner stands: the layer holds its lights, then the banner.
 * @param layer - the layer
 * @returns the banner's position
 */
function standing(layer: ReturnType<typeof createBannerLayer>): Vector3 {
  return layer.object.children[1]?.position ?? new Vector3(Number.NaN, Number.NaN, Number.NaN)
}

afterEach(() => {
  vi.restoreAllMocks()
})

describe('createBannerLayer', () => {
  describe('happy path', () => {
    it('raises the kingdom’s banner over France, in France’s colour, at its centre on the relief', () => {
      const { layer, written } = setup()
      layer.point({ u: 0.2, v: 0.5 })
      expect(layer.object.visible).toBe(true)
      expect(written.map(({ text }) => text)).toEqual(['REAUME DE', 'France'])
      expect(colours(layer)).toContain('055dd9')
      // From afar the realm is France and Aquitaine together: its centre in the middle of the map.
      expect(standing(layer).x).toBeCloseTo(5, 1)
      expect(standing(layer).y).toBeCloseTo(0.2)
    })
  })

  describe('variants', () => {
    it('shows Aquitaine as France from afar, as the fills paint it', () => {
      const { layer, written } = setup()
      layer.point({ u: 0.8, v: 0.5 })
      expect(written.at(-1)?.text).toBe('France')
    })

    it('hands the banner to Aquitaine, in its own colour, once the zoom reveals the vassals', () => {
      const { layer, written } = setup()
      layer.point({ u: 0.8, v: 0.5 })
      layer.setDetail(1)
      // The name as written: its French title on its own line, in capitals, the proper name under it (ATLAS-448).
      expect(written.map(({ text }) => text).join(' ')).toContain('DUCHÉ D’ Aquitaine')
      expect(colours(layer)).toContain('59c066')
      // Aquitaine alone, the east half: its centre there.
      expect(standing(layer).x).toBeCloseTo(7.5, 1)
    })

    // The dev, 2026-12-01: a banner for the peoples too — a tribe, drawn with no fill, wears its registry's colour.
    it('dresses a territory the map does not fill in its own colour from the registry', () => {
      const regionSet = franceYear()
      const france = regionSet.authored?.year.registry.territories.find(
        ({ id }) => id === 'fr-couronne'
      )
      if (france === undefined) throw new Error('no France in the fixture')
      ;(france as { colour: string | null }).colour = '#c9a46a'
      const { layer, sources } = setup(regionSet)
      ;(sources as { tintLevels: unknown }).tintLevels = [[null, null]]
      layer.point({ u: 0.2, v: 0.5 })
      expect(layer.object.visible).toBe(true)
      expect(colours(layer)).toContain('c9a46a')
    })
  })

  describe('managed errors', () => {
    it('shows no banner for a year with no registry, read from the payloads', () => {
      const { regions, year } = franceYear()
      const { layer } = setup({ year, regions })
      layer.point({ u: 0.2, v: 0.5 })
      expect(layer.object.visible).toBe(false)
    })

    it('shows no banner, and says why, for a territory with no colour on the map nor in the registry', () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
      const { layer, sources } = setup()
      ;(sources as { tintLevels: unknown }).tintLevels = [[null, null]]
      layer.point({ u: 0.2, v: 0.5 })
      expect(layer.object.visible).toBe(false)
      expect(warn).toHaveBeenCalledWith(expect.stringContaining('no colour'))
    })
  })

  // L4: N/A — the year is read from the sources handed in; a territory a region names and the registry lacks is refused
  // when the year is read (`yearConsistency`), never here.

  describe('edge cases', () => {
    it('shows its lights only with its banner, so the overlay’s pass is skipped while none shows', () => {
      const { layer } = setup()
      expect(layer.object.visible).toBe(false)
      layer.point({ u: 0.2, v: 0.5 })
      expect(layer.object.visible).toBe(true)
      layer.point(null)
      expect(layer.object.visible).toBe(false)
    })

    it('turns its lights with the camera, the banner about its upright', () => {
      const { layer } = setup()
      layer.point({ u: 0.2, v: 0.5 })
      const camera = {
        position: new Vector3(5, 20, 30),
        quaternion: new Quaternion(0.3, 0.1, 0, 0.95).normalize(),
      }
      layer.faceCamera(camera, 0)
      expect(layer.object.children[0]?.quaternion.equals(camera.quaternion)).toBe(true)
      expect(layer.object.children[1]?.rotation.x).toBe(0)
    })

    it('prepares its models and every territory’s centre while the page is idle, and stops once disposed', () => {
      const pieces: (() => void)[] = []
      const { layer } = setup(franceYear(), (piece) => pieces.push(piece))
      // The year is read at the first frame: the warm-up is asked for then, nothing built before.
      layer.setDetail(0)
      expect(pieces).toHaveLength(1)
      pieces.shift()?.()
      expect(pieces).toHaveLength(1)
      layer.dispose()
      pieces.shift()?.()
      expect(pieces).toHaveLength(0)
    })

    // Review QUAL-002: the warm-up of a year left would go on centring its territories, off screen.
    it('stops warming a year up once another is read', () => {
      const pieces: (() => void)[] = []
      const { layer, sources } = setup(franceYear(), (piece) => pieces.push(piece))
      layer.setDetail(0)
      const first = pieces.shift()
      ;(sources as { regionSet: RegionSet }).regionSet = franceYear()
      layer.setDetail(0)
      // The new year's warm-up is asked for; the old one's piece, run now, asks for no other.
      expect(pieces).toHaveLength(1)
      first?.()
      expect(pieces).toHaveLength(1)
    })

    it('stands on the overlay, its darkened ground on the map, and leaves both when disposed', () => {
      const { layer, scenes } = setup()
      expect(scenes.overlay.children).toEqual([layer.object])
      expect(scenes.map.children).toHaveLength(1)
      layer.dispose()
      expect(scenes.overlay.children).toHaveLength(0)
      expect(scenes.map.children).toHaveLength(0)
    })

    it('shows nothing before a year', () => {
      const { layer } = setup(null)
      layer.point({ u: 0.2, v: 0.5 })
      expect(layer.object.visible).toBe(false)
    })

    it('reads a new year when the region set changes', () => {
      const { layer, sources, written } = setup()
      layer.point({ u: 0.2, v: 0.5 })
      const next = franceYear()
      const france = next.authored?.year.registry.territories[0]
      if (france !== undefined) france.name = 'Kingdom of France'
      ;(sources as { regionSet: RegionSet }).regionSet = next
      layer.setDetail(0)
      expect(written.at(-1)?.text).toBe('France')
      expect(written.at(-2)?.text).toBe('KINGDOM OF')
    })
  })
})
