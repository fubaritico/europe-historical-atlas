/**
 * The relief as a ray walks it (`picking/terrainRay`, ATLAS-611): its height as drawn at a place of the world — the
 * draped projection's surface, its live exaggeration applied, so the walk meets what the reader sees — the highest it
 * stands, and the way back from a place of the world to the map's grid. Read from the relief mesh and the projection
 * every overlay is laid with, never recomputed apart from them.
 */

import { meshNodeHeights, meshWorldDepth } from './reliefMesh'

import type { DrapeProjection } from './drapeProjection'
import type { ReliefMesh } from './reliefMesh'
import type { Ground } from '../../picking/groundPicker'
import type { UvPoint } from '@europe-historical-atlas/core/data/coastlineSource'

/** What the ground is read from. */
export interface GroundDeps {
  /** The relief mesh, with its live exaggeration in `scale.y`. */
  readonly relief: ReliefMesh
  /** The projection every overlay is draped with. */
  readonly projection: Pick<DrapeProjection, 'draped'>
  /** The grid the plane was sized from. */
  readonly frame: { readonly width: number; readonly height: number }
  /** The plane's width on X, in world units. */
  readonly worldWidth: number
}

/** The highest node of each relief geometry, kept: a scan of a million and a half heights is not made per move. */
const highest = new WeakMap<object, number>()

/**
 * The highest node of a relief, before its exaggeration.
 * @param relief - the relief mesh
 * @returns its height, in world units
 */
function highestNode(relief: ReliefMesh): number {
  const known = highest.get(relief.geometry)
  if (known !== undefined) return known
  const { array, stride, offset } = meshNodeHeights(relief)
  let top = 0
  for (let index = offset; index < array.length; index += stride)
    top = Math.max(top, array[index] ?? 0)
  highest.set(relief.geometry, top)
  return top
}

/**
 * The ground as it stands this moment.
 * @param deps - the relief, the projection, the grid, the plane's width
 * @returns the ground
 */
export function groundOf(deps: GroundDeps): Ground {
  const { relief, projection, frame, worldWidth } = deps
  const worldDepth = meshWorldDepth(frame, worldWidth)
  const toGrid = (x: number, z: number): UvPoint | null => {
    const u = x / worldWidth + 0.5
    const v = z / worldDepth + 0.5
    return u < 0 || u > 1 || v < 0 || v > 1 ? null : { u, v }
  }
  const exaggeration = relief.scale.y
  return {
    toGrid,
    surface: {
      heightAt: (x, z) => {
        const point = toGrid(x, z)
        return point === null ? null : projection.draped(point.u, point.v)[1] * exaggeration
      },
      ceiling: highestNode(relief) * exaggeration,
      floor: 0,
    },
  }
}
