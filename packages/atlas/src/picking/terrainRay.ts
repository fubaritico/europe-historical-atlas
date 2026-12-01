/**
 * Where a ray meets the relief, walked along the grid of heights rather than cast against its triangles (ATLAS-611,
 * the dev's call of 2026-12-01, option « A »). The banner follows the pointer: a cast against the relief's three
 * million triangles, as a click makes (`surfacePicker`), costs tens of milliseconds a time — fine for a click, a
 * stutter at every pointer move. The relief is a height field, and a height field is met by walking: from where the
 * ray comes under the highest the relief can stand to where it reaches the sea, in even steps, the first step found
 * under the surface is narrowed by halving — and the sea, at the walk's end, is met wherever the map is. A hundred or so readings of the height, well under a millisecond.
 *
 * Answers **where**, never what — as the surface picker does. Pure arithmetic, exercised with literals. The other way
 * out, a tree of the triangles (`three-mesh-bvh`), is written on ATLAS-611, kept for the day the atlas must point at
 * any 3D object and not only the ground.
 */

/** A point or a direction in the world. */
export type Vec3 = readonly [number, number, number]

/** The relief as the walk reads it. */
export interface TerrainSurface {
  /**
   * The height of the surface as drawn, at a place of the world.
   * @param x - east, in world units
   * @param z - south, in world units
   * @returns the height in world units, its exaggeration applied; `null` off the map
   */
  readonly heightAt: (x: number, z: number) => number | null
  /** The highest the surface stands anywhere, in world units: where the walk starts. */
  readonly ceiling: number
  /** The lowest: the sea, where the walk ends. */
  readonly floor: number
}

/** How many even steps the walk takes from the ceiling to the floor. */
const STEPS = 96
/** How many halvings narrow the step the surface was crossed in. */
const HALVINGS = 14

/**
 * Where a ray first meets the relief.
 * @param origin - where the ray starts: the camera
 * @param direction - where it goes; need not be of unit length
 * @param surface - the relief
 * @returns the point met, on the surface; `null` when the ray rises, or reaches the sea off the map
 */
export function rayOnTerrain(origin: Vec3, direction: Vec3, surface: TerrainSurface): Vec3 | null {
  const [ox, oy, oz] = origin
  const [dx, dy, dz] = direction
  // A ray that does not come down never reaches the ground.
  if (!(dy < 0)) return null
  // From where it comes under the ceiling — or the camera, if under it already — to where it reaches the floor.
  const start = Math.max(0, (surface.ceiling - oy) / dy)
  const end = (surface.floor - oy) / dy
  if (!(end >= start)) return null
  /**
   * How far above the surface the ray is at a distance along it.
   * @param t - the distance, in lengths of `direction`
   * @returns the gap; `+Infinity` off the map, where there is no surface to meet
   */
  const gap = (t: number): number => {
    const height = surface.heightAt(ox + dx * t, oz + dz * t)
    return height === null ? Infinity : oy + dy * t - height
  }
  // 1. The first even step that ends under the surface. The last ends on the sea's level, which the sea lies at: met
  // there on the map, whatever the rounding leaves of the gap — a hair above it, the ray went through the sea and a
  // pointer over the water raised no banner (the dev, 2026-12-01: « la bannière doit pouvoir s'afficher sur l'eau »).
  let above = start
  let below: number | null = null
  for (let step = 1; step <= STEPS; step++) {
    const t = start + ((end - start) * step) / STEPS
    if (step === STEPS ? gap(t) !== Infinity : gap(t) <= 0) {
      below = t
      break
    }
    above = t
  }
  if (below === null) return null
  // 2. That step narrowed by halving, to the point the ray crosses the surface.
  let under: number = below
  for (let halving = 0; halving < HALVINGS; halving++) {
    const middle: number = (above + under) / 2
    if (gap(middle) <= 0) under = middle
    else above = middle
  }
  const x = ox + dx * under
  const z = oz + dz * under
  const height = surface.heightAt(x, z)
  return height === null ? null : [x, height, z]
}
