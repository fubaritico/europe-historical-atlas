/**
 * The territory's banner as a model (ATLAS-611): what rises over a polity the reader hovers. Chosen on its bench,
 * `/banners.html`, the dev, 2026-12-01 (*"it looks good"*): from the top, a finial that says the rank, the panel the
 * name is written on, and the conquest bench's hanging banner « D » (ATLAS-477, 2026-11-20: hung from its crossbar,
 * a swallow's tail at its foot, floating a little) in the polity's colour — its emblem in a later iteration — on a
 * mast and its stepped foot. **Six degrees**, by the rank's score (`core/data/bannerName.bannerDegreeOf`), give its
 * size, smaller at each degree (`BANNER_SIZES`); the finial is the rank's (`meshes/finials`).
 */

import {
  BoxGeometry,
  CylinderGeometry,
  ExtrudeGeometry,
  Matrix4,
  Shape,
  SphereGeometry,
} from 'three'

import { FINIALS } from './meshes/finials'

import type { FinialName } from './meshes/finials'
import type { Motions, Part } from '../events/icons/meshes/parts'
import type { EventIconPalette } from '../events/icons/palette'
import type { BannerDegree } from '@europe-historical-atlas/core/data/bannerName'

/** How tall the mast stands to its tip, in build units — the model is fitted to its box afterwards. */
export const MAST_HEIGHT = 2.1

/**
 * The mast's share of a banner's height on screen at its degree's size (`BANNER_SIZES`): the banner is sized by its
 * mast, its finial standing over it at its own height (the dev, 2026-12-01) — about the empire's banner's share.
 */
export const MAST_SHARE = 0.85
/** The mast's radius. */
const MAST_RADIUS = 0.03

/**
 * The panel's height: 0.4 first, a quarter larger since (the dev, 2026-12-01: *"agrandis un petit peu le panneau"*, so
 * the name reads at once — step by step). The name's letters follow it (`nameBoard`).
 */
const PANEL_HEIGHT = 0.5
/** The name's panel: its size, its depth, and the height of its middle — just under the finial. */
export const PANEL = {
  // 1 first, a quarter wider with its height: the panel keeps its proportions.
  width: 1.25,
  height: PANEL_HEIGHT,
  // 0.09 first: seen a little from above, the plank's top showed as an empty band over the name (the dev, 2026-12-01).
  depth: 0.04,
  middle: MAST_HEIGHT - 0.06 - PANEL_HEIGHT / 2,
} as const
/** How far the gold frame stands out around the panel. */
const PANEL_FRAME = 0.035

/** The motions of the panel's two parts, its gold frame and its face: grown taller from its foot (`panelPlacement`). */
const PANEL_MOTION = { frame: 'panelFrame', face: 'panelFace' } as const

/** The motion the head follows — the finial and the mast's top above the panel: lifted as the panel grows. */
const HEAD_MOTION = 'head'

/** The foot of the panel's frame, which it grows from: the crossbar and the cloth below it never move. */
const PANEL_FOOT = PANEL.middle - PANEL.height / 2 - PANEL_FRAME

/** The panel's whole height, its frame included. */
const PANEL_TALL = PANEL.height + 2 * PANEL_FRAME

/** How thick the cloth is: enough for a faceted edge to catch the light. */
const CLOTH_THICKNESS = 0.024
/** How much taller a strip is cut than its share, so two neighbours never show a gap as they turn. */
const STRIP_OVERLAP = 1.08
/** How many level strips the cloth is cut into: the conquest bench's count, a multiple of three for the fork. */
const STRIPS = 24
/** How far the foot of the cloth swings: the conquest bench's « D » (the dev, 2026-11-20: *"for D and E, it's fine"*). */
const SWING = 0.05
/** How long one swing takes, in seconds. */
const PERIOD = 2.4
/** How long the wave is that runs down the cloth, in build units. */
const WAVELENGTH = 1
/** The hanging cloth: its width, how far it hangs, and the height of its crossbar, under the panel's frame. */
const BANNER = {
  width: 0.72,
  length: 1,
  bar: PANEL.middle - PANEL.height / 2 - PANEL_FRAME - 0.07,
} as const
/** Where the cloth hangs, before the mast. */
const CLOTH_DEPTH = MAST_RADIUS + CLOTH_THICKNESS

/**
 * Bring a finial's parts, built standing on the origin, to the mast's tip at a scale.
 * @param parts - the parts, built standing on the origin
 * @param scale - how much they are scaled
 * @returns the same parts, scaled and lifted onto the mast's tip
 */
function onTip(parts: Part[], scale: number): Part[] {
  for (const part of parts) {
    part.geometry.scale(scale, scale, scale)
    if (part.at === undefined) part.geometry.translate(0, MAST_HEIGHT, 0)
    else {
      const [x, y, z] = part.at
      part.at = [x * scale, y * scale + MAST_HEIGHT, z * scale]
    }
  }
  return parts
}

/**
 * How tall each degree's mast stands beside the empire's, which is 1 — its finial over it at its own height — **the order of the ranks' scale** (the
 * dev, 2026-12-01: kept for the sizes, whatever the finial).
 */
export const BANNER_SIZES: Readonly<Record<BannerDegree, number>> = {
  6: 1,
  5: 0.88,
  4: 0.84,
  3: 0.8,
  2: 0.58,
  1: 0.52,
}

/**
 * The mast on its stepped foot — the oriflamme's foot, two slices of cylinder.
 * @returns its parts
 */
function mast(): Part[] {
  return [
    // Up to the panel's foot, never through it (the dev, 2026-12-01).
    {
      geometry: new CylinderGeometry(MAST_RADIUS, MAST_RADIUS, PANEL_FOOT, 10),
      colour: 'gold',
      at: [0, PANEL_FOOT / 2, 0],
    },
    { geometry: new CylinderGeometry(0.14, 0.14, 0.045, 14), colour: 'gold', at: [0, 0.0225, 0] },
    { geometry: new CylinderGeometry(0.09, 0.09, 0.045, 14), colour: 'gold', at: [0, 0.0675, 0] },
  ]
}

/**
 * The name's panel, standing on the mast's top: a pale board in a gold frame.
 * @returns its parts
 */
function panel(): Part[] {
  return [
    {
      geometry: new BoxGeometry(
        PANEL.width + 2 * PANEL_FRAME,
        PANEL.height + 2 * PANEL_FRAME,
        PANEL.depth * 0.7
      ),
      colour: 'gold',
      at: [0, PANEL.middle, 0],
      moves: PANEL_MOTION.frame,
    },
    {
      geometry: new BoxGeometry(PANEL.width, PANEL.height, PANEL.depth),
      colour: 'limestone',
      at: [0, PANEL.middle, 0],
      moves: PANEL_MOTION.face,
    },
  ]
}

/** A piece of the cloth across one cut of it: from where to where, and in which colour. */
interface Span {
  /** Its left edge, from the cloth's middle. */
  from: number
  /** Its right edge. */
  to: number
  /** Its colour — the polity's, or the gold of its band. */
  colour: keyof EventIconPalette
}

/**
 * The hanging cloth's outline, forked at its foot into two points, a gold band across its upper part — « D ».
 * @param depth - how far under the bar
 * @returns its spans, left to right
 */
function forkedBanner(depth: number): Span[] {
  const half = BANNER.width / 2
  const colour: keyof EventIconPalette = depth > 0.1 && depth < 0.2 ? 'gold' : 'cloth'
  const fork = BANNER.length * (2 / 3)
  if (depth <= fork) return [{ from: -half, to: half, colour }]
  const notch = Math.min(half - 0.012, ((depth - fork) / (BANNER.length - fork)) * half)
  return [
    { from: -half, to: -notch, colour },
    { from: notch, to: half, colour },
  ]
}

/**
 * Where a strip sits on the wave at a moment: how far forward, and how steeply the cloth runs there — still at the
 * bar, freer toward the foot.
 * @param seconds - the moment
 * @param depth - how far the strip hangs under the bar
 * @returns the offset and the slope
 */
function onWave(seconds: number, depth: number): { aside: number; slope: number } {
  const phase = 2 * Math.PI * (seconds / PERIOD - depth / WAVELENGTH)
  const reach = (SWING * depth) / BANNER.length
  return {
    aside: reach * Math.sin(phase),
    slope: ((-2 * Math.PI) / WAVELENGTH) * reach * Math.cos(phase),
  }
}

/**
 * One strip's piece: a flat quadrilateral between two cuts of the cloth, built about the strip's own middle.
 * @param corners - its four corners, in order round it
 * @returns the geometry
 */
function stripGeometry(corners: [number, number][]): ExtrudeGeometry {
  const shape = new Shape()
  for (const [index, [x, y]] of corners.entries()) {
    if (index === 0) shape.moveTo(x, y)
    else shape.lineTo(x, y)
  }
  shape.closePath()
  const geometry = new ExtrudeGeometry(shape, { depth: CLOTH_THICKNESS, bevelEnabled: false })
  geometry.translate(0, 0, -CLOTH_THICKNESS / 2)
  return geometry
}

/**
 * The height of a strip's middle.
 * @param index - which strip, counted from the bar
 * @returns its height
 */
const stripLevel = (index: number): number => BANNER.bar - (index + 0.5) * (BANNER.length / STRIPS)

/**
 * The name of a strip's motion.
 * @param index - which strip, counted from the bar
 * @returns the name its parts and `BANNER_MOTIONS` share
 */
const stripMotion = (index: number): string => `strip${String(index)}`

/**
 * The hanging cloth, cut into level strips, each a moving part under its strip's motion.
 * @returns the parts
 */
function cloth(): Part[] {
  const height = BANNER.length / STRIPS
  const half = (height * STRIP_OVERLAP) / 2
  const parts: Part[] = []
  for (let index = 0; index < STRIPS; index++) {
    const upper = forkedBanner(index * height + height * 0.001)
    const lower = forkedBanner((index + 1) * height - height * 0.001)
    for (const [at, span] of upper.entries()) {
      const end = lower[at] ?? span
      parts.push({
        geometry: stripGeometry([
          [span.from, half],
          [span.to, half],
          [end.to, -half],
          [end.from, -half],
        ]),
        colour: span.colour,
        at: [0, stripLevel(index), CLOTH_DEPTH],
        moves: stripMotion(index),
      })
    }
  }
  return parts
}

/** How each strip is placed at a moment: moved forward along the wave, turned about the bar's line to run along it. */
export const BANNER_MOTIONS: Motions = Object.fromEntries(
  Array.from({ length: STRIPS }, (_, index) => [
    stripMotion(index),
    {
      place: (seconds, into) => {
        const { aside, slope } = onWave(seconds, (index + 0.5) * (BANNER.length / STRIPS))
        return into
          .makeRotationX(-Math.atan(slope))
          .setPosition(0, stripLevel(index), CLOTH_DEPTH + aside)
      },
    },
  ])
)

/**
 * The crossbar the cloth hangs from, a small ball at each end.
 * @returns its parts
 */
function crossbar(): Part[] {
  const width = BANNER.width + 0.12
  const bar = new CylinderGeometry(0.022, 0.022, width, 8)
  bar.rotateZ(Math.PI / 2)
  return [
    { geometry: bar, colour: 'gold', at: [0, BANNER.bar, CLOTH_DEPTH] },
    ...[-1, 1].map((side): Part => ({
      geometry: new SphereGeometry(0.04, 8, 6),
      colour: 'gold',
      at: [(side * width) / 2, BANNER.bar, CLOTH_DEPTH],
    })),
  ]
}

/**
 * How the panel has grown to hold its name, shared by the motions of one banner and set at each show — in two passes
 * (the dev, 2026-12-01): **taller first, its width kept**, as many lines as the name needs at its letters' size (« le
 * panneau ne prend pas de largeur supplémentaire … sinon on a l'impression qu'une entité politique est plus importante
 * qu'une autre »); **then, if a word alone is still wider than the panel** (« Lotharingia » touched the edges), the
 * whole panel grown with its proportions, so the word has its margin. As tall as its text and its margins, under its own
 * size for a short name (`nameBoard`).
 */
export interface PanelGrowth {
  /** The face's height over its own, from the lines: 1 at its own size. */
  tall: number
  /** The whole panel's scale, for a word too wide: 1 most of the time. */
  wide: number
}

/**
 * Where a part of the panel stands, grown: its face taller, the whole scaled, its frame round it, its foot where it was
 * — so it rises and never covers the crossbar below.
 * @param growth - how the panel has grown
 * @param part - the face, or the frame round it
 * @param into - the matrix to write
 * @returns `into`, in the units the parts were built in
 */
export function panelPlacement(
  growth: PanelGrowth,
  part: 'face' | 'frame',
  into: Matrix4
): Matrix4 {
  const { tall, wide } = growth
  const face = PANEL.height * tall
  // The frame keeps its own thickness about the taller face; the whole is then scaled alike on every axis.
  const height = part === 'face' ? tall : (face + 2 * PANEL_FRAME) / PANEL_TALL
  return into
    .makeScale(wide, wide * height, wide)
    .setPosition(0, PANEL_FOOT + wide * (PANEL_FRAME + face / 2), 0)
}

/**
 * How far the head rises as the panel grows: as much as the panel's top does.
 * @param growth - how the panel has grown
 * @returns the rise, in the units the parts were built in
 */
export function headLift(growth: PanelGrowth): number {
  return growth.wide * (PANEL.height * growth.tall + 2 * PANEL_FRAME) - PANEL_TALL
}

/**
 * The motions of one banner: its cloth's strips, its panel grown, its head lifted — both read from its growth.
 * @param growth - the banner's growth, set at each show
 * @returns the motions
 */
export function bannerMotions(growth: PanelGrowth): Motions {
  return {
    ...BANNER_MOTIONS,
    [PANEL_MOTION.frame]: { place: (_seconds, into) => panelPlacement(growth, 'frame', into) },
    [PANEL_MOTION.face]: { place: (_seconds, into) => panelPlacement(growth, 'face', into) },
    [HEAD_MOTION]: { place: (_seconds, into) => into.makeTranslation(0, headLift(growth), 0) },
  }
}

/**
 * Parts made one moving piece with their places baked in: they move as one, by the head's motion.
 * @param parts - the parts, placed and turned
 * @returns them, each about the origin of the whole, moving by the head's motion
 */
function asHead(parts: Part[]): Part[] {
  return parts.map((part) => {
    const place = new Matrix4().makeRotationY(part.turn ?? 0)
    if (part.at !== undefined) place.setPosition(...part.at)
    return {
      geometry: part.geometry.applyMatrix4(place),
      colour: part.colour,
      at: [0, 0, 0],
      moves: HEAD_MOTION,
    }
  })
}

/**
 * The head: the finial on the tip, and the mast's top between the panel and it, which rise together as the panel grows.
 * @param finial - which finial
 * @returns its parts
 */
function head(finial: FinialName): Part[] {
  const { parts, scale } = FINIALS[finial]
  const top = PANEL_FOOT + PANEL_TALL
  const stub = MAST_HEIGHT - top + 0.01
  return asHead([
    ...onTip(parts(), scale),
    {
      geometry: new CylinderGeometry(MAST_RADIUS, MAST_RADIUS, stub, 10),
      colour: 'gold',
      at: [0, top + stub / 2, 0],
    },
  ])
}

/**
 * A banner wearing a finial: its mast, its crossbar and hanging cloth, its panel and its head — the finial on the tip.
 * @param finial - which finial (`meshes/finials`)
 * @returns its parts, built anew at each call
 */
export function bannerParts(finial: FinialName): Part[] {
  return [...mast(), ...crossbar(), ...cloth(), ...panel(), ...head(finial)]
}

/**
 * The height a model's parts reach, as built — what its fit divides by, so a piece laid on it afterwards (the name)
 * lands where it was meant to.
 * @param parts - the parts, as built
 * @returns the top above the lowest point
 */
export function builtHeight(parts: readonly Part[]): number {
  let low = Infinity
  let high = -Infinity
  for (const { geometry, at } of parts) {
    geometry.computeBoundingBox()
    const box = geometry.boundingBox
    if (box === null) continue
    const lift = at?.[1] ?? 0
    low = Math.min(low, box.min.y + lift)
    high = Math.max(high, box.max.y + lift)
  }
  return high - low
}
