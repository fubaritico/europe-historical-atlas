import type { ImageSize } from './imageGeometry'

/**
 * The **envelope** of a reference image (EHA-699, the dev, 2026-12-11): how the file's rectangle is bent before its four
 * corners carry it onto the map — Illustrator's *Enveloppe de distorsion* — so a plate printed on a cone (its parallels
 * arcs, its meridians running together) can be straightened over the map, which draws its parallels straight.
 *
 * **Two styles, one geometry.** The *arc* is Illustrator's: the box bent into a fan — its horizontal lines arcs of
 * concentric circles, its vertical lines radii. The *cone* is the same polar geometry run the other way, for a plate
 * printed on a cone: it unrolls the fan around the cone's apex, the arcs becoming straight lines and the converging
 * meridians parallel. A positive value of either **flattens a plate whose parallels curve like a U** (the north of Europe on
 * a conic plate) — the middle is lifted, the ends lowered.
 *
 * **The progressive stretch is apart from the envelope** (the dev's panels of 2026-12-11, « Étirement progressif »): it
 * belongs to the image, not to a style, and acts on the bent picture last.
 *
 * **Coordinates.** A point of the file is `(u, v)` in the unit square, `u` to the right and `v` down. The envelope takes
 * it to `(x, y)` in the same box; the four corners then carry the box onto the backdrop (`quadPoint`), by a true
 * perspective. So the corners move, scale, turn and tilt the picture, and the envelope bends it in its own box.
 */

/** The arc: Illustrator's *Arc* — a bend, from −100 to 100 (percent). */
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
}

/** The cone: a polar unrolling around the apex of the plate's cone. */
export interface ConeWarp {
  /** The style. */
  style: 'cone'
  /** How tight the cone is, from −100 to 100 (percent) — the inverse of the apex's distance; positive puts the apex above the box. */
  curvature: number
}

/** An envelope. An image with none is flat: its corners alone place it. */
export type ImageWarp = ArcWarp | ConeWarp

/**
 * The progressive stretch of an image (the dev, 2026-12-11, « Étirement progressif »): how much, and where it starts.
 */
export interface RowStretch {
  /** How much, from −100 to 100 (percent): the latitude of the row the stretch starts at, 100 % being 45°. */
  amount: number
  /** Where it starts, from the bottom of the box up, from 0 to 100 (percent): 0 at the bottom, 100 at the top — no stretch. */
  start: number
}

/** The curvature of a cone at 100 %, in the inverse of box heights: its apex 0.67 box heights from the middle line. */
const CONE_CURVATURE = 1.5

/** The share of the range below which a value is no bend at all. */
const NEAR_ZERO = 1e-9

/** A point of the box. */
type BoxPoint = readonly [number, number]

/** The range of a curvature and of a stretch, in percent — what the store clamps to, and what a field offers. */
export const PERCENT_RANGE = { min: -100, max: 100 } as const

/** The range of where a stretch starts, from the bottom up, in percent. */
export const START_RANGE = { min: 0, max: 100 } as const

/**
 * A percentage brought into {@link PERCENT_RANGE}.
 * @param value - what a slider gave
 * @returns the value clamped
 */
function percent(value: number): number {
  return Math.min(PERCENT_RANGE.max, Math.max(PERCENT_RANGE.min, value))
}

/**
 * An envelope with every value in range.
 * @param warp - the envelope
 * @returns the envelope clamped, or `null` when a value is not a number (the caller says so)
 */
export function clampImageWarp(warp: ImageWarp): ImageWarp | null {
  if (warp.style === 'arc') {
    return Number.isFinite(warp.bend)
      ? { style: 'arc', axis: warp.axis, bend: percent(warp.bend) }
      : null
  }
  return Number.isFinite(warp.curvature)
    ? { style: 'cone', curvature: percent(warp.curvature) }
    : null
}

/**
 * A stretch with every value in range.
 * @param stretch - the stretch
 * @returns the stretch clamped, or `null` when a value is not a number (the caller says so)
 */
export function clampRowStretch(stretch: RowStretch): RowStretch | null {
  if (!Number.isFinite(stretch.amount) || !Number.isFinite(stretch.start)) return null
  return {
    amount: percent(stretch.amount),
    start: Math.min(START_RANGE.max, Math.max(START_RANGE.min, stretch.start)),
  }
}

/**
 * The stretch an image carries, from the two numbers it keeps.
 * @param image - the image
 * @param image.stretch - how much, or absent for none
 * @param image.stretchStart - where it starts, absent for the bottom
 * @returns the stretch, or `undefined` when there is none to apply
 */
export function rowStretchOf(image: {
  stretch?: number | undefined
  stretchStart?: number | undefined
}): RowStretch | undefined {
  const amount = image.stretch ?? 0
  return Math.abs(amount) < NEAR_ZERO ? undefined : { amount, start: image.stretchStart ?? 0 }
}

/**
 * The box bent into a fan about a centre below it: its horizontal lines become arcs of concentric circles and its
 * vertical lines run on radii — Illustrator's *Arc*. The bottom edge keeps its two corners, so the fan is drawn from the
 * box's own base; its radius follows from the angle.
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
 * then drawn from the top edge.
 * @param warp - the arc
 * @param u - across the file, 0 to 1
 * @param v - down the file, 0 to 1
 * @param aspect - the file's width over its height
 * @returns the point in the box
 */
function arcPoint(warp: ArcWarp, u: number, v: number, aspect: number): BoxPoint {
  const theta = (Math.abs(warp.bend) / 100) * Math.PI
  if (theta < NEAR_ZERO) return [u, v]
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
  return down ? [outward, bentAlong] : [bentAlong, outward]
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
  const across = (u - 0.5) * aspect
  const along = side * (v - (0.5 - side * reach))
  const radius = Math.hypot(across, along)
  const angle = Math.atan2(across, along)
  return [0.5 + (angle * reach) / aspect, 0.5 + side * (radius - reach)]
}

/** The latitude of the row the stretch starts at, at 100 %, in radians: 45°. */
const STRETCH_START_LATITUDE = (45 * Math.PI) / 180

/**
 * The latitudes a picture covers from its bottom to its top at a stretch of 100 %, in radians: 35°, the span of a plate of
 * Europe (about 30° to 65° north). An assumption about the plates the author reports, not a measure of one — change it for a
 * plate that covers another span.
 */
const STRETCH_LATITUDE_SPAN = (35 * Math.PI) / 180

/** The latitude past which a Mercator height is carried on a straight line, in radians: 85°, where the map runs away. */
const MERCATOR_LIMIT = (85 * Math.PI) / 180

/**
 * The height of a latitude on a Mercator map, for a unit globe — carried on its tangent past {@link MERCATOR_LIMIT}, so
 * a picture pushed far past the pole still has a place for every row.
 * @param latitude - the latitude, in radians
 * @returns its distance from the equator on the map
 */
function mercatorHeight(latitude: number): number {
  const clamped = Math.max(-MERCATOR_LIMIT, Math.min(MERCATOR_LIMIT, latitude))
  const height = Math.log(Math.tan(Math.PI / 4 + clamped / 2))
  return height + (latitude - clamped) / Math.cos(clamped)
}

/**
 * A row of the box moved to where a stretch puts it — the **Mercator** law (the dev, 2026-12-11: the rows spread as the
 * *inverse of a cosine* — the secant — towards the north). The rows of the picture are even in latitude; from the row the
 * stretch starts at, going up, the parallels are drawn further and further apart, as on a Mercator map. The rows below
 * the start are left as they are, and the start's own row keeps its place and its spacing.
 * @param stretch - the stretch
 * @param y - down the box, 0 to 1
 * @returns the row's place
 */
function stretchedRow(stretch: RowStretch, y: number): number {
  const start = 1 - stretch.start / 100
  const share = stretch.amount / 100
  if (y >= start || Math.abs(share) < NEAR_ZERO) return y
  const startLatitude = share * STRETCH_START_LATITUDE
  // The span grows with the stretch, so that a small stretch is a small change.
  const span = Math.abs(share) * STRETCH_LATITUDE_SPAN
  const height = mercatorHeight(startLatitude + (start - y) * span) - mercatorHeight(startLatitude)
  return start - (height * Math.cos(startLatitude)) / span
}

/**
 * Where the envelope and the stretch take a point of the file, in the box.
 * @param warp - the envelope, or `undefined` for a flat image
 * @param u - across the file, 0 to 1
 * @param v - down the file, 0 to 1
 * @param size - the file's pixels, whose proportions the angles need
 * @param stretch - the progressive stretch, or `undefined` for none: it comes last, on the bent picture, so it is independent
 *   of the envelope (the dev, 2026-12-11: « ça cuit la transformation, et je peux l'étirer pour finir de faire un Mercator »)
 * @returns the point, in the box
 */
export function warpedBoxPoint(
  warp: ImageWarp | undefined,
  u: number,
  v: number,
  size: ImageSize,
  stretch?: RowStretch
): BoxPoint {
  const aspect = size.width / size.height
  let point: BoxPoint = [u, v]
  if (warp !== undefined) {
    point = warp.style === 'arc' ? arcPoint(warp, u, v, aspect) : conePoint(warp, u, v, aspect)
  }
  return stretch === undefined ? point : [point[0], stretchedRow(stretch, point[1])]
}
