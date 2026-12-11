import type { ImageSize } from './imageGeometry'

/**
 * The **envelope** of a reference image (EHA-699, the dev, 2026-12-11): how the file's rectangle is bent before its four
 * corners carry it onto the map — Illustrator's *Enveloppe de distorsion* — so a plate printed on a cone (its parallels
 * arcs, its meridians running together) can be straightened over the map, which draws its parallels straight.
 *
 * **Two styles, one geometry.** The *arc* is Illustrator's, as its dialogue shows it: the box bent into a fan — its
 * horizontal lines arcs of concentric circles, its vertical lines radii — and the two distortions that tilt it. The *cone*
 * is the same polar geometry run the other way, for a plate printed on a cone: it unrolls the fan around the cone's apex,
 * the arcs becoming straight lines and the converging meridians parallel. A positive value of either **flattens a plate
 * whose parallels curve like a U** (the north of Europe on a conic plate) — the middle is lifted, the ends lowered.
 *
 * **Coordinates.** A point of the file is `(u, v)` in the unit square, `u` to the right and `v` down. The envelope takes
 * it to `(x, y)` in the same box; the four corners then carry the box onto the backdrop (`quadPoint`), by a true
 * perspective. So the corners move, scale, turn and tilt the picture, and the envelope bends it in its own box.
 */

/** The arc: Illustrator's *Arc* — a bend, and the two distortions that tilt it. Each from −100 to 100 (percent). */
export interface ArcWarp {
  /** The style. */
  style: 'arc'
  /** Which way it bends: across the width (`horizontal`, the top and the bottom curve) or down the height. */
  axis: 'horizontal' | 'vertical'
  /**
   * How far the box is bent into a fan, 100 % being a half circle: positive fans it open towards the top (or the left,
   * for a vertical bend), negative the other way. The edge the fan is drawn from keeps its corners where they are.
   */
  bend: number
  /** Scales the height across the width: positive makes the right side taller and the left shorter. */
  horizontal: number
  /** Scales the width down the height: positive makes the top narrower and the bottom wider. */
  vertical: number
}

/** The cone: a polar unrolling around the apex of the plate's cone. Each from −100 to 100 (percent). */
export interface ConeWarp {
  /** The style. */
  style: 'cone'
  /** How tight the cone is — the inverse of the apex's distance; positive puts the apex above the box. */
  curvature: number
  /** Where the central meridian runs, from the middle of the box, in percent of its width. */
  centre: number
}

/** An envelope. An image with none is flat: its corners alone place it. */
export type ImageWarp = ArcWarp | ConeWarp

/** The curvature of a cone at 100 %, in the inverse of box heights: its apex 0.67 box heights from the middle line. */
const CONE_CURVATURE = 1.5

/** The share of the range below which a value is no bend at all. */
const NEAR_ZERO = 1e-9

/** A point of the box. */
type BoxPoint = readonly [number, number]

/**
 * A percentage brought into −100…100.
 * @param value - what a slider gave
 * @returns the value clamped
 */
function percent(value: number): number {
  return Math.min(100, Math.max(-100, value))
}

/**
 * An envelope with every value in range.
 * @param warp - the envelope
 * @returns the envelope clamped, or `null` when a value is not a number (the caller says so)
 */
export function clampImageWarp(warp: ImageWarp): ImageWarp | null {
  const values =
    warp.style === 'arc'
      ? [warp.bend, warp.horizontal, warp.vertical]
      : [warp.curvature, warp.centre]
  if (!values.every(Number.isFinite)) return null
  return warp.style === 'arc'
    ? {
        style: 'arc',
        axis: warp.axis,
        bend: percent(warp.bend),
        horizontal: percent(warp.horizontal),
        vertical: percent(warp.vertical),
      }
    : { style: 'cone', curvature: percent(warp.curvature), centre: percent(warp.centre) }
}

/**
 * The box bent into a fan about a centre below it: its horizontal lines become arcs of concentric circles and its
 * vertical lines run on radii — Illustrator's *Arc*, as his dialogue shows it. The bottom edge keeps its two corners, so
 * the fan is drawn from the box's own base; its radius follows from the angle.
 * @param u - along the bend, 0 to 1
 * @param v - across it, 0 at the far edge and 1 at the base
 * @param aspect - the length along the bend over the length across it, so the angles are true
 * @param theta - the fan's opening, in radians, positive
 * @returns the point, `x` along the bend and `y` across it, in the box
 */
function fanPoint(u: number, v: number, aspect: number, theta: number): BoxPoint {
  const reach = aspect / (2 * Math.sin(theta / 2))
  const radius = reach + (1 - v)
  const angle = (u - 0.5) * theta
  const centre = 1 + reach * Math.cos(theta / 2)
  return [0.5 + (radius * Math.sin(angle)) / aspect, centre - radius * Math.cos(angle)]
}

/**
 * Illustrator's arc: the bend turns the box into a fan along the chosen axis — the other way for a negative bend, the fan
 * then drawn from the top edge — then the two distortions scale the height across the width and the width down the
 * height, about the middle of the box.
 * @param warp - the arc
 * @param u - across the file, 0 to 1
 * @param v - down the file, 0 to 1
 * @param aspect - the file's width over its height
 * @returns the point in the box
 */
function arcPoint(warp: ArcWarp, u: number, v: number, aspect: number): BoxPoint {
  const theta = (Math.abs(warp.bend) / 100) * Math.PI
  let [x, y]: BoxPoint = [u, v]
  if (theta >= NEAR_ZERO) {
    const down = warp.axis === 'vertical'
    const flipped = warp.bend < 0
    const [along, across] = down ? [v, u] : [u, v]
    const [bentAlong, bentAcross] = fanPoint(
      along,
      flipped ? 1 - across : across,
      down ? 1 / aspect : aspect,
      theta
    )
    const outward = flipped ? 1 - bentAcross : bentAcross
    ;[x, y] = down ? [outward, bentAlong] : [bentAlong, outward]
  }
  const height = 0.5 + (y - 0.5) * (1 + (warp.horizontal / 100) * (u - 0.5))
  const width = 0.5 + (x - 0.5) * (1 + (warp.vertical / 100) * (v - 0.5))
  return [width, height]
}

/**
 * The cone's unrolling: the point's polar coordinates about the apex — its angle and its distance — laid out as a
 * straight grid, the middle line keeping its length.
 * @param warp - the cone
 * @param u - across the file, 0 to 1
 * @param v - down the file, 0 to 1
 * @param aspect - the file's width over its height, so the angles are true
 * @returns the point in the box
 */
function conePoint(warp: ConeWarp, u: number, v: number, aspect: number): BoxPoint {
  const k = (warp.curvature / 100) * CONE_CURVATURE
  if (Math.abs(k) < NEAR_ZERO) return [u, v]
  const side = Math.sign(k)
  const reach = 1 / Math.abs(k)
  const meridian = 0.5 + warp.centre / 100
  const across = (u - meridian) * aspect
  const along = side * (v - (0.5 - side * reach))
  const radius = Math.hypot(across, along)
  const angle = Math.atan2(across, along)
  return [meridian + (angle * reach) / aspect, 0.5 + side * (radius - reach)]
}

/**
 * Where the envelope takes a point of the file, in the box.
 * @param warp - the envelope, or `undefined` for a flat image
 * @param u - across the file, 0 to 1
 * @param v - down the file, 0 to 1
 * @param size - the file's pixels, whose proportions the cone's angles need
 * @returns the point, in the box
 */
export function warpedBoxPoint(
  warp: ImageWarp | undefined,
  u: number,
  v: number,
  size: ImageSize
): BoxPoint {
  if (warp === undefined) return [u, v]
  return warp.style === 'arc'
    ? arcPoint(warp, u, v, size.width / size.height)
    : conePoint(warp, u, v, size.width / size.height)
}
