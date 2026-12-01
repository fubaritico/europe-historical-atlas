/**
 * Two crowns of the crowns' bench (ATLAS-287), moved here when the territory banner took them for its finials
 * (ATLAS-611, the dev, 2026-12-01: a crown, a big crown, a round, by status): the Holy Roman Empire's closed crown, « E »,
 * over an empire, and the kings' open crown of ball points, « B », which the banner has since given up for the crown's
 * ring (`scene/banner/meshes/finials`). The bench still shows them among its candidates, from here.
 */

import { BoxGeometry, CylinderGeometry, IcosahedronGeometry, SphereGeometry } from 'three'

import {
  CROWN_RADIUS,
  arch,
  archedOutline,
  around,
  bead,
  beadedBand,
  leaned,
  onRing,
  plate,
  pointOutline,
  radians,
  stone,
  stones,
  upArch,
} from './crownShapes'

import type { Colour } from './crownShapes'
import type { Part } from './parts'

/** The radius every crown's band is turned at. */
const RADIUS = CROWN_RADIUS

/**
 * The pearls bordering one panel of the Empire's crown: up its two sides and round its arch.
 * @param angle - where the panel faces
 * @param reach - how far from the axis the pearls stand
 * @param width - the panel's width
 * @param height - the panel's height
 * @returns the pearls
 */
function panelBorder(angle: number, reach: number, width: number, height: number): Part[] {
  const half = width / 2 - 0.028
  const spring = height - width / 2
  const sides = [0.05, spring / 2, spring - 0.02].flatMap((up): [number, number][] => [
    [-half, up],
    [half, up],
  ])
  const round = [30, 60, 90, 120, 150].map((degree): [number, number] => [
    Math.cos(radians(degree)) * half,
    spring + Math.sin(radians(degree)) * half,
  ])
  return [...sides, ...round].map(([along, up]): Part => ({
    geometry: bead(0.017),
    colour: 'pearl',
    at: onRing(angle, reach, up, along),
  }))
}

/**
 * The stones of one great panel of the Empire's crown: red, blue and pearl in turn, a great one in the middle.
 * @param angle - where the panel faces
 * @param reach - how far from the axis its face stands
 * @returns the stones
 */
function panelStones(angle: number, reach: number): Part[] {
  const colours: readonly Colour[] = ['jewel', 'pearl', 'sapphire']
  return [0.12, 0.25, 0.38].flatMap((height, row) =>
    [-0.085, 0, 0.085].map((along, column): Part => ({
      geometry: stone(row === 1 && column === 1 ? 0.052 : 0.034),
      colour: colours[(row + column) % colours.length] ?? 'jewel',
      at: onRing(angle, reach, height, along),
      turn: angle,
    }))
  )
}

/**
 * The jewelled cross on the brow of the Empire's crown, standing on its front panel.
 * @param reach - how far from the axis the front panel stands
 * @param foot - the front panel's height
 * @returns the cross and its stones
 */
function browCross(reach: number, foot: number): Part[] {
  const set: readonly (readonly [number, number, Colour])[] = [
    [0, 0.26, 'sapphire'],
    [-0.12, 0.26, 'jewel'],
    [0.12, 0.26, 'jewel'],
    [0, 0.11, 'pearl'],
    [0, 0.37, 'pearl'],
  ]
  return [
    {
      geometry: plate(archedOutline(0.1, 0.44), 0.04, 0.008),
      colour: 'gold',
      at: [0, foot - 0.02, reach],
    },
    { geometry: new BoxGeometry(0.34, 0.1, 0.05), colour: 'gold', at: [0, foot + 0.26, reach] },
    ...set.map(([along, up, colour]): Part => ({
      geometry: stone(0.034),
      colour,
      at: [along, foot + up, reach + 0.035],
    })),
  ]
}

/**
 * One panel of the Empire's crown: a great one covered in stones, or a lesser one enamelled, each bordered in pearls.
 * @param angle - where it faces
 * @param great - whether it is one of the four great panels
 * @returns its parts
 */
function empirePanel(angle: number, great: boolean): Part[] {
  const width = 2 * RADIUS * Math.sin(Math.PI / 8)
  const reach = RADIUS * Math.cos(Math.PI / 8)
  const height = great ? 0.62 : 0.48
  const face: Part[] = great
    ? panelStones(angle, reach + 0.035)
    : [
        {
          geometry: plate(archedOutline(width * 0.55, 0.3), 0.02, 0.005),
          colour: 'sapphire',
          at: onRing(angle, reach + 0.03, 0.08),
          turn: angle,
        },
      ]
  return [
    {
      geometry: plate(archedOutline(width, height), 0.05),
      colour: 'gold',
      at: onRing(angle, reach, 0),
      turn: angle,
    },
    ...face,
    ...panelBorder(angle, reach + 0.035, width, height),
  ]
}

/**
 * E — the crown of the Holy Roman Empire (`charlemagne-hre-1` and `-2`): eight arched panels in an octagon, bordered
 * in pearls, four covered in stones and four enamelled, a jewelled cross on the brow, one arch from brow to nape.
 * @returns its parts
 */
export function empireParts(): Part[] {
  const reach = RADIUS * Math.cos(Math.PI / 8)
  return [
    ...around(8).flatMap((angle, index) => empirePanel(angle, index % 2 === 0)),
    {
      geometry: new SphereGeometry(0.4, 12, 5, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.45, 1),
      colour: 'velvet',
      at: [0, 0.3, 0],
    },
    {
      geometry: arch(reach, 0.8, 0.035, 4, 1.5),
      colour: 'gold',
      at: [0, 0.47, 0],
      turn: Math.PI / 2,
    },
    ...upArch(
      Math.PI / 2,
      reach + 0.045,
      0.8,
      0.47,
      [30, 45, 60, 75, 90, 105, 120, 135, 150],
      0.03
    ),
    ...browCross(reach, 0.62),
  ]
}

/** How many points the crown carries, tall and short in turn. */
const CROWN_POINTS = 8

/** The band's height: where the points spring. */
const CROWN_BAND_HEIGHT = 0.22

/** A tall point's height above the band. */
const CROWN_TALL_POINT = 0.54

/** The height of the short point standing between two tall ones. */
const CROWN_SHORT_POINT = 0.28

/** How far a point leans outward, in radians. */
const CROWN_POINT_LEAN = 0.24

/**
 * One point of the crown: drawn in to a neck, a collar, a ball and its knob.
 * @param angle - where it stands
 * @param height - its height
 * @param foot - where it springs
 * @returns its parts
 */
function ballPoint(angle: number, height: number, foot: number): Part[] {
  const width = 2 * CROWN_RADIUS * Math.sin(Math.PI / CROWN_POINTS) * 1.04
  const at = onRing(angle, CROWN_RADIUS - 0.03, foot)
  const upright = (geometry: Part['geometry'], lift: number): Part => ({
    geometry: leaned(geometry, lift, CROWN_POINT_LEAN),
    colour: 'gold',
    at,
    turn: angle,
  })
  return [
    upright(plate(pointOutline(width, height, 0.06), 0.04), 0),
    upright(new CylinderGeometry(0.052, 0.036, 0.05, 8), height + 0.02),
    upright(new IcosahedronGeometry(0.072, 1), height + 0.108),
    upright(bead(0.024), height + 0.19),
  ]
}

/**
 * B — the kings' open crown: eight points drawn in to a neck, tall and short in turn, a ball on each, on a band
 * between two beaded rows, a cut stone under each point, red and blue in turn. The map's crown for a few hours of
 * 2026-11-17, until the dev chose « H » in its place on the map itself.
 * @returns its parts
 */
export function ballPointParts(): Part[] {
  return [
    ...beadedBand(CROWN_BAND_HEIGHT, 0, 'gold'),
    ...stones(CROWN_POINTS, CROWN_BAND_HEIGHT / 2, 0.036, Math.PI / CROWN_POINTS),
    ...around(CROWN_POINTS).flatMap((angle, index) =>
      ballPoint(angle, index % 2 === 0 ? CROWN_TALL_POINT : CROWN_SHORT_POINT, CROWN_BAND_HEIGHT)
    ),
  ]
}
