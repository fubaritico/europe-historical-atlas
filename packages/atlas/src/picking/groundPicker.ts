/**
 * The point of the map's grid under a place of the screen, for the territory's banner (ATLAS-611): the camera's ray
 * through that place, walked along the relief (`terrainRay`), and the point met taken back to the grid. Where the
 * surface picker casts against every triangle for a click, this walks the heights, fast enough for every pointer rest.
 */

import { Raycaster, Vector2 } from 'three'

import { toNdc } from './surfacePicker'
import { rayOnTerrain } from './terrainRay'

import type { ClientRect } from './surfacePicker'
import type { TerrainSurface } from './terrainRay'
import type { UvPoint } from '@europe-historical-atlas/core/data/coastlineSource'
import type { Camera } from 'three'

/** The ground: the surface the walk reads, and the way from the world to the grid. */
export interface Ground {
  /** The surface. */
  readonly surface: TerrainSurface
  /**
   * A place of the world on the map's grid.
   * @param x - east, in world units
   * @param z - south, in world units
   * @returns the grid point, or `null` off the map
   */
  readonly toGrid: (x: number, z: number) => UvPoint | null
}

/** What the picker reads. */
export interface GroundPickerDeps {
  /** The camera the screen is seen through. */
  readonly camera: Camera
  /** The ground as it stands this moment, or `null` before the relief is built. */
  readonly ground: () => Ground | null
}

/**
 * Build the picker.
 * @param deps - the camera, the ground
 * @returns the picker: a place of the screen to a grid point, `null` off the map or before the relief
 */
export function createGroundPicker(
  deps: GroundPickerDeps
): (clientX: number, clientY: number, rect: ClientRect) => UvPoint | null {
  const raycaster = new Raycaster()
  const pointer = new Vector2()
  return (clientX, clientY, rect) => {
    const ground = deps.ground()
    // An element with no surface cannot be pointed at: checked, as the surface picker does, rather than left to a
    // non-finite ray.
    if (ground === null || rect.width === 0 || rect.height === 0) return null
    const { x, y } = toNdc(clientX, clientY, rect)
    raycaster.setFromCamera(pointer.set(x, y), deps.camera)
    const { origin, direction } = raycaster.ray
    const hit = rayOnTerrain(
      [origin.x, origin.y, origin.z],
      [direction.x, direction.y, direction.z],
      ground.surface
    )
    return hit === null ? null : ground.toGrid(hit[0], hit[2])
  }
}
