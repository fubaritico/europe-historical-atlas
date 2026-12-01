import { Mesh, MeshBasicMaterial, PlaneGeometry } from 'three'
import { describe, expect, it, vi } from 'vitest'

import { groundOf } from './groundSurface'

import type { ReliefMesh } from './reliefMesh'

/**
 * A relief of 2 × 2 cells laid flat, its highest node at a height.
 * @param top - the highest node's height
 * @param exaggeration - its `scale.y`
 * @returns the mesh
 */
function relief(top: number, exaggeration: number): ReliefMesh {
  const geometry = new PlaneGeometry(12, 6, 2, 2)
  geometry.rotateX(-Math.PI / 2)
  geometry.getAttribute('position').setY(4, top)
  const mesh = new Mesh(geometry, new MeshBasicMaterial())
  mesh.scale.y = exaggeration
  return mesh
}

/** A grid twice as wide as tall: a 12-unit plane is 6 deep. */
const FRAME = { width: 200, height: 100 }

describe('groundOf', () => {
  describe('happy path', () => {
    it('reads the draped surface’s height at a place, exaggerated', () => {
      const draped = vi.fn((): [number, number, number] => [0, 0.5, 0])
      const ground = groundOf({
        relief: relief(1, 3),
        projection: { draped },
        frame: FRAME,
        worldWidth: 12,
      })
      expect(ground.surface.heightAt(0, 0)).toBe(1.5)
      expect(draped).toHaveBeenCalledWith(0.5, 0.5)
    })

    it('stands its ceiling at the highest node, exaggerated, and its floor at the sea', () => {
      const ground = groundOf({
        relief: relief(0.8, 2),
        projection: { draped: () => [0, 0, 0] },
        frame: FRAME,
        worldWidth: 12,
      })
      expect(ground.surface.ceiling).toBeCloseTo(1.6)
      expect(ground.surface.floor).toBe(0)
    })
  })

  describe('variants', () => {
    it('takes a place of the world back to the grid', () => {
      const ground = groundOf({
        relief: relief(1, 1),
        projection: { draped: () => [0, 0, 0] },
        frame: FRAME,
        worldWidth: 12,
      })
      // The plane is 12 wide and 6 deep, centred on the origin: its north-west corner is (−6, −3).
      expect(ground.toGrid(-6, -3)).toEqual({ u: 0, v: 0 })
      expect(ground.toGrid(3, 1.5)).toEqual({ u: 0.75, v: 0.75 })
    })
  })

  describe('managed errors', () => {
    it('has no surface off the map', () => {
      const ground = groundOf({
        relief: relief(1, 1),
        projection: { draped: () => [0, 1, 0] },
        frame: FRAME,
        worldWidth: 12,
      })
      expect(ground.toGrid(7, 0)).toBeNull()
      expect(ground.surface.heightAt(0, -4)).toBeNull()
    })
  })

  // L4: N/A — pure arithmetic over a mesh and a projection handed in.

  describe('edge cases', () => {
    it('scans a relief’s heights once, then keeps its highest node', () => {
      const mesh = relief(1, 1)
      groundOf({
        relief: mesh,
        projection: { draped: () => [0, 0, 0] },
        frame: FRAME,
        worldWidth: 12,
      })
      mesh.geometry.getAttribute('position').setY(4, 9)
      const again = groundOf({
        relief: mesh,
        projection: { draped: () => [0, 0, 0] },
        frame: FRAME,
        worldWidth: 12,
      })
      expect(again.surface.ceiling).toBe(1)
    })
  })
})
