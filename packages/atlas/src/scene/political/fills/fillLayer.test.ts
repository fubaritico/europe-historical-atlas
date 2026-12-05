// @vitest-environment jsdom
import { Group } from 'three'
import { describe, expect, it } from 'vitest'

import { createFillLayer } from './fillLayer'
import { bandKmAttribute } from './fillShader'
import {
  LORD,
  VASSAL,
  bandedPolities,
  options,
  relief,
  texture,
  twoPolities,
} from './testing/fillFixtures'

import type { FillArrays } from '@europe-historical-atlas/core/pipeline/fillBuffers'

/**
 * The first mesh of a fill layer.
 * @param layer - the layer
 * @returns its first mesh
 * @throws when the layer holds none — a layer always holds one at least
 */
function first(layer: ReturnType<typeof createFillLayer>): (typeof layer.meshes)[number] {
  const [mesh] = layer.meshes
  if (mesh === undefined) throw new Error('test: the fill layer holds no mesh')
  return mesh
}

/**
 * Fills of two triangles, each its own tile's run.
 * @returns the arrays, sorted by tile
 */
function tiledArrays(): FillArrays {
  return {
    positions: Float32Array.from([0, 0, 0, 1, 0, 0, 0, 0, 1, 5, 2, 5, 6, 2, 5, 5, 2, 6]),
    tints: [new Uint8Array(24).fill(255)],
    bandDepth: new Uint8Array(6),
    bandKm: [new Float32Array(6)],
    indices: Uint32Array.from([0, 1, 2, 3, 4, 5]),
    tileRanges: [
      { tile: 0, start: 0, count: 3, sphere: [0.5, 0, 0.5, 0.8] },
      { tile: 3, start: 3, count: 3, sphere: [5.5, 2, 5.5, 0.8] },
    ],
  }
}

/**
 * Two more tiles' fills, as a second lot.
 * @returns the arrays, sorted by tile
 */
function moreTiles(): FillArrays {
  return {
    ...tiledArrays(),
    tileRanges: [
      { tile: 7, start: 0, count: 3, sphere: [9, 0, 9, 0.8] },
      { tile: 8, start: 3, count: 3, sphere: [12, 0, 12, 0.8] },
    ],
  }
}

describe('createFillLayer', () => {
  describe('happy path', () => {
    it('builds one mesh drawn after the relief, pulled forward in depth to win against it', () => {
      const layer = createFillLayer(options())
      expect(layer.object.renderOrder).toBeGreaterThan(relief.renderOrder)
      expect(first(layer).material.polygonOffset).toBe(true)
      expect(first(layer).material.polygonOffsetFactor).toBeLessThan(0)
      layer.dispose()
    })
  })

  describe('variants', () => {
    it('follows a new texture and a new blend without a rebuild', () => {
      const layer = createFillLayer(options())
      const next = texture()
      layer.setMap(next)
      layer.setLook('multiply', 0.4)
      expect(first(layer).material.uniforms.map?.value).toBe(next)
      expect(first(layer).material.uniforms.mode?.value).toBe(1)
      expect(first(layer).material.uniforms.strength?.value).toBe(0.4)
      layer.dispose()
    })

    it('carries one attribute per level and opens on the deepest, every polity in its own colour', () => {
      const layer = createFillLayer(
        options({
          fills: twoPolities(),
          tintLevels: [
            [LORD, LORD],
            [LORD, VASSAL],
          ],
        })
      )
      expect(first(layer).geometry.getAttribute('tint0')).toBeDefined()
      expect(first(layer).geometry.getAttribute('tint1')).toBeDefined()
      expect(first(layer).material.uniforms.detail?.value).toBe(1)
      layer.dispose()
    })

    // ATLAS-398, ATLAS-603: the vassal's band rides on its depth and one distance per level, read by the shader's band.
    it('carries each vertex’s band depth and its distance at each level for the shader', () => {
      const layer = createFillLayer(
        options({
          fills: bandedPolities(),
          tintLevels: [
            [LORD, LORD],
            [LORD, VASSAL],
          ],
          bandDepths: [0, 1],
        })
      )
      const count = first(layer).geometry.getAttribute('position').count
      expect(first(layer).geometry.getAttribute('bandDepth').count).toBe(count)
      expect([
        first(layer).geometry.getAttribute(bandKmAttribute(0)).count,
        first(layer).geometry.getAttribute(bandKmAttribute(1)).count,
        'bandKm2' in first(layer).geometry.attributes,
      ]).toEqual([count, count, false])
      expect(first(layer).material.fragmentShader).toContain('bandShade')
      layer.dispose()
    })

    it('follows the zoom’s detail without touching the geometry', () => {
      const layer = createFillLayer(
        options({
          fills: twoPolities(),
          tintLevels: [
            [LORD, LORD],
            [LORD, VASSAL],
          ],
        })
      )
      const before = first(layer).geometry.getAttribute('tint0')
      layer.setDetail(0.25)
      expect(first(layer).material.uniforms.detail?.value).toBe(0.25)
      expect(first(layer).geometry.getAttribute('tint0')).toBe(before)
      layer.dispose()
    })
  })

  // ATLAS-638: the triangles sorted by tile, one mesh a tile over the same buffers.
  describe('by tile', () => {
    it('draws one mesh a tile, each its tile’s run of the one index buffer', () => {
      const layer = createFillLayer({ ...options(), arrays: tiledArrays() })

      expect(layer.object).toBeInstanceOf(Group)
      expect(layer.object.children).toEqual(layer.meshes)
      expect(layer.meshes.map(({ geometry }) => geometry.drawRange)).toEqual([
        { start: 0, count: 3 },
        { start: 3, count: 3 },
      ])
      layer.dispose()
    })

    it('gives each tile its own ball, so the renderer can leave it out', () => {
      const layer = createFillLayer({ ...options(), arrays: tiledArrays() })
      const balls = layer.meshes.map(({ geometry }) => geometry.boundingSphere)

      expect(balls.map((ball) => [ball?.center.x, ball?.center.y, ball?.center.z])).toEqual([
        [0.5, 0, 0.5],
        [5.5, 2, 5.5],
      ])
      expect(balls.map((ball) => ball?.radius)).toEqual([0.8, 0.8])
      // Its box too, around the ball: none is computed from the positions, which are the whole year's.
      expect(layer.meshes.map(({ geometry }) => geometry.boundingBox?.min.x)).toEqual([
        0.5 - 0.8,
        5.5 - 0.8,
      ])
      layer.dispose()
    })

    it('shares every buffer and the material across the tiles, so nothing is uploaded twice', () => {
      const layer = createFillLayer({ ...options(), arrays: tiledArrays() })
      const [west, east] = layer.meshes

      expect(east?.material).toBe(west?.material)
      expect(east?.geometry.index).toBe(west?.geometry.index)
      expect(east?.geometry.getAttribute('position')).toBe(west?.geometry.getAttribute('position'))
      expect(east?.geometry.getAttribute('tint0')).toBe(west?.geometry.getAttribute('tint0'))
      layer.dispose()
    })

    it('draws every tile after the relief, and retunes them all at once', () => {
      const layer = createFillLayer({ ...options(), arrays: tiledArrays() })
      layer.setDetail(0.5)

      expect(layer.meshes.every((mesh) => mesh.renderOrder > relief.renderOrder)).toBe(true)
      expect(layer.meshes.map((mesh) => mesh.material.uniforms.detail?.value as number)).toEqual([
        0.5, 0.5,
      ])
      layer.dispose()
    })

    it('frees every tile’s geometry on dispose', () => {
      const layer = createFillLayer({ ...options(), arrays: tiledArrays() })
      let freed = 0
      for (const mesh of layer.meshes) mesh.geometry.addEventListener('dispose', () => (freed += 1))
      layer.dispose()

      expect(freed).toBe(2)
    })

    // A group even for one tile (ATLAS-638): the tiles out of frame join it when they come.
    it('is a group of its one mesh when the fills hold a single tile', () => {
      const [range] = tiledArrays().tileRanges ?? []
      const layer = createFillLayer({
        ...options(),
        arrays: { ...tiledArrays(), tileRanges: range === undefined ? [] : [range] },
      })

      expect(layer.object).toBeInstanceOf(Group)
      expect(layer.object.children).toEqual(layer.meshes)
      expect(layer.meshes.length).toBe(1)
      expect(first(layer).geometry.drawRange).toEqual({ start: 0, count: 3 })
      layer.dispose()
    })

    it('is an empty group, drawing nothing, when a year sorted by tile fills no polity', () => {
      const layer = createFillLayer({
        ...options(),
        arrays: {
          positions: new Float32Array(),
          tints: [new Uint8Array()],
          bandDepth: new Uint8Array(),
          bandKm: [new Float32Array()],
          indices: new Uint32Array(),
          tileRanges: [],
        },
      })

      expect(layer.meshes).toEqual([])
      expect(layer.object).toBeInstanceOf(Group)
      expect(layer.object.children).toEqual([])
      // Its setters and its dispose still hold: the layer is a handle like any other.
      expect(() => {
        layer.setDetail(0)
        layer.dispose()
      }).not.toThrow()
    })

    it('stays one mesh, the object itself, when the fills come as one run', () => {
      const layer = createFillLayer(options())

      expect(layer.meshes).toEqual([layer.object])
      expect(first(layer).geometry.boundingSphere).toBeNull()
      layer.dispose()
    })
  })

  describe('managed errors', () => {
    it('builds an empty mesh when no polity has a tint', () => {
      const layer = createFillLayer(options({ tintLevels: [[null]] }))
      expect(first(layer).geometry.getAttribute('position').count).toBe(0)
      layer.dispose()
    })
  })

  // L4 (unmanaged errors): N/A — no asynchronous work, no outside source; a missing uniform is a
  // programming error and throws, which `setLook`'s own test would show the day one is renamed.

  describe('edge cases', () => {
    it('frees its geometry and material on dispose', () => {
      const layer = createFillLayer(options())
      let freed = 0
      first(layer).geometry.addEventListener('dispose', () => (freed += 1))
      first(layer).material.addEventListener('dispose', () => (freed += 1))
      layer.dispose()
      expect(freed).toBe(2)
    })
  })

  // ATLAS-638: the tiles in frame are laid first, the others join the layer when they come.
  describe('more tiles', () => {
    it('adds the other tiles’ meshes to the layer’s group, under its one material', () => {
      const layer = createFillLayer({ ...options(), arrays: tiledArrays() })
      const added = layer.add(moreTiles()) ?? []
      expect([added.length, layer.meshes.length, layer.object.children.length]).toEqual([2, 4, 4])
      expect(added.every((mesh) => mesh.material === first(layer).material)).toBe(true)
      // Each new tile is culled by its own ball, as the first ones are.
      expect(added.map((mesh) => mesh.geometry.boundingSphere?.center.x)).toEqual([9, 12])
      layer.dispose()
    })

    it('reaches the added tiles with every setter, and frees them with the layer', () => {
      const layer = createFillLayer({ ...options(), arrays: tiledArrays() })
      const [mesh] = layer.add(moreTiles()) ?? []
      if (mesh === undefined) throw new Error('test: nothing was added')
      layer.setDetail(0)
      layer.setLook('multiply', 0.4)
      expect([
        mesh.material.uniforms.detail?.value,
        mesh.material.uniforms.strength?.value,
      ]).toEqual([0, 0.4])
      let freed = 0
      mesh.geometry.addEventListener('dispose', () => freed++)
      layer.dispose()
      expect(freed).toBe(1)
    })

    it('adds nothing, and says so, once the layer was freed', () => {
      const layer = createFillLayer({ ...options(), arrays: tiledArrays() })
      layer.dispose()
      expect([layer.add(moreTiles()), layer.meshes.length]).toEqual([null, 2])
    })

    it('refuses a lot that is not this layer’s: not sorted by tile, or in other levels of homage', () => {
      const layer = createFillLayer({ ...options(), arrays: tiledArrays() })
      const { tileRanges: _ranges, ...oneRun } = moreTiles()
      const twoLevels = { ...moreTiles(), tints: [new Uint8Array(24), new Uint8Array(24)] }
      expect(() => layer.add(oneRun)).toThrow('not sorted by tile')
      expect(() => layer.add(twoLevels)).toThrow('come in 2 levels, the layer in 1')
      layer.dispose()
    })

    it('refuses tiles added to fills laid as one run', () => {
      const layer = createFillLayer(options())
      expect(() => layer.add(moreTiles())).toThrow('laid as one run')
      layer.dispose()
    })
  })
})
