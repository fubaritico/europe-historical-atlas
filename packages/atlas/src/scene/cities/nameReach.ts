/**
 * How much of a city shows at its distance from the camera (ATLAS-295, the dev, 2026-10-31): close up, the cities at the back of a
 * tilted view shrink with the perspective and their names become unreadable — Philippopolis, Smyrne, even
 * Constantinople. **What makes a name unreadable is its distance to the camera**, so a city shows whole only while it
 * is no further from the camera than a share of the camera's distance to the point it looks at — the centre of the screen.
 * On screen that is nearly a level line: below it every city whole, above it fainter and fainter (the dev: *« plus ça va vers le haut […]
 * moins on en voit »*); seen from straight above, every city is about as far, and every one shows. It replaced a circle
 * around the centre, which cut the cities at the bottom of the screen — the nearest, and the most legible. The share is
 * the level of detail's (`detail/detailLevels`, `nameReach`), tightening as the zoom closes in. **Past the reach a city
 * fades with its distance** (the dev, 2026-12-29: « une transparence progressive »): whole up to the reach, gone at
 * {@link REACH_GONE} times it — its name and its point alike. It replaced a cut at the reach, faded in time.
 */

import { Vector3 } from 'three'

import type { CameraPose } from '../events/markers'

/**
 * Where a city is gone, in reaches. Twice the reach was tried first and fell at the very top of a tilted screen: the
 * dev had it brought in (2026-12-29).
 */
export const REACH_GONE = 1.4

/** Where the camera looks on the ground, and how far it is from it. */
export interface LookedAt {
  /** The point on the ground plane the camera's axis meets. */
  readonly x: number
  /** The point on the ground plane the camera's axis meets. */
  readonly z: number
  /** The camera's distance to it, in world units. */
  readonly distance: number
}

/** The camera's axis, worked in at every frame. */
const axis = new Vector3()

/**
 * The point the camera looks at: where its axis meets the ground plane (`y = 0`).
 * @param camera - where the camera stands and how it is turned
 * @returns the point and the distance to it, or `null` when the camera looks level or up and meets no ground
 */
export function lookedAt(camera: CameraPose): LookedAt | null {
  axis.set(0, 0, -1).applyQuaternion(camera.quaternion)
  if (axis.y >= 0) return null
  const distance = -camera.position.y / axis.y
  return {
    x: camera.position.x + axis.x * distance,
    z: camera.position.z + axis.z * distance,
    distance,
  }
}

/**
 * How much of a city shows at its distance from the camera: whole within the reach, then fading evenly to nothing.
 * @param city - the city's point, in the world
 * @param camera - where the camera stands
 * @param looked - where the camera looks, and how far that is
 * @param share - the reach, as a share of the camera's distance to the point it looks at (the level of detail's)
 * @returns `1` within the reach, `0` from {@link REACH_GONE} times it
 */
export function reachOpacity(
  city: Vector3,
  camera: Vector3,
  looked: LookedAt,
  share: number
): number {
  const reaches = city.distanceTo(camera) / (looked.distance * share)
  return Math.min(1, Math.max(0, (REACH_GONE - reaches) / (REACH_GONE - 1)))
}
