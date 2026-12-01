/**
 * The banner's finials — what stands on the mast's tip and says what the territory is (ATLAS-611). **The size of the
 * banner is its degree's, 0 to 6, by the rank's score; the finial is the rank's** (the dev, 2026-12-01: *« l'ordre
 * d'échelle … il faut le garder pour les tailles. En revanche, là où la différence se fait, c'est … en haut de la
 * bannière »*): a degree has its finial, and a rank may wear another — the crescent of Islam where the Christian cross
 * or crown would stand, the count the duke's ring made smaller, the archbishop the orb and its cross.
 *
 * Each finial is built standing on the origin, in its own units, with the scale it is brought to the mast's tip at
 * (`bannerModel.onTip`).
 */

import { BoxGeometry, CylinderGeometry, Shape, TorusGeometry } from 'three'

import { crownParts, crownRingParts } from '../../events/icons/meshes/crown'
import {
  CROWN_RADIUS,
  around,
  band,
  bead,
  beadedBand,
  onRing,
  plate,
} from '../../events/icons/meshes/crownShapes'
import { empireParts } from '../../events/icons/meshes/regalCrowns'

import type { Part } from '../../events/icons/meshes/parts'
import type { BannerDegree } from '@europe-historical-atlas/core/data/bannerName'

/** The finials, by name. */
export type FinialName =
  | 'closedCrown'
  | 'openCrown'
  | 'crescentCrown'
  | 'crownRing'
  | 'archedRing'
  | 'greatHelm'
  | 'muralCrown'
  | 'smallCrownRing'
  | 'crescent'
  | 'orbCross'
  | 'largeOrbCross'
  | 'orbCrescent'
  | 'ball'
  | 'bead'

/** A finial: what it is, its parts standing on the origin, and the scale it stands on the mast's tip at. */
export interface Finial {
  /** What it is, in the dev's language. */
  readonly idea: string
  /** Its parts, built anew at each call, standing on the origin. */
  readonly parts: () => Part[]
  /** How much they are scaled on the mast's tip. */
  readonly scale: number
}

/**
 * A crescent, its horns up: a disc with a smaller one taken out of it, off centre — standing on the origin.
 * @param radius - the outer disc's radius
 * @returns its geometry, a plate facing the reader
 */
function crescentPlate(radius: number): Part['geometry'] {
  const inner = radius * 0.82
  const offset = radius * 0.42
  // Where the two circles cross, above and below the axis.
  const x = (radius * radius - inner * inner + offset * offset) / (2 * offset)
  const y = Math.sqrt(radius * radius - x * x)
  const outerFrom = Math.atan2(y, x)
  const innerFrom = Math.atan2(y, x - offset)
  const shape = new Shape()
  // The outer edge round the back, from the upper crossing to the lower one; the inner edge back, round its own back.
  shape.absarc(0, 0, radius, outerFrom, 2 * Math.PI - outerFrom, false)
  shape.absarc(offset, 0, inner, -innerFrom, innerFrom, true)
  // Turned a quarter, so the opening faces up; lifted to stand on the origin.
  return plate(shape, radius * 0.22, radius * 0.04)
    .rotateZ(Math.PI / 2)
    .translate(0, radius, 0)
}

/**
 * An orb with something standing on a rod over it — the rod long enough for what it bears to stand clear of the orb,
 * seen a little from above (the dev, 2026-12-01: « allonger la tige … pour qu'on puisse bien voir la croix détachée et
 * le croissant détaché »).
 * @param radius - the orb's radius
 * @param rod - the rod's length, between the orb's top and what it bears
 * @param above - what stands on it, built standing on the origin
 * @returns its parts
 */
function orbWith(radius: number, rod: number, above: Part[]): Part[] {
  const top = radius * 2
  for (const part of above) {
    const [x, y, z] = part.at ?? [0, 0, 0]
    part.at = [x, y + top + rod, z]
  }
  return [
    { geometry: bead(radius), colour: 'gold', at: [0, radius, 0] },
    {
      geometry: new CylinderGeometry(radius * 0.12, radius * 0.12, rod + radius * 0.4, 8),
      colour: 'gold',
      at: [0, top + rod / 2, 0],
    },
    ...above,
  ]
}

/**
 * The cross on the orb: an upright and its bar.
 * @param radius - the orb's radius
 * @returns its parts, standing on the origin
 */
function cross(radius: number): Part[] {
  return [
    {
      geometry: new BoxGeometry(radius * 0.22, radius * 0.9, radius * 0.22),
      colour: 'gold',
      at: [0, radius * 0.45, 0],
    },
    {
      geometry: new BoxGeometry(radius * 0.6, radius * 0.22, radius * 0.22),
      colour: 'gold',
      at: [0, radius * 0.55, 0],
    },
  ]
}

/**
 * The crown's ring with a crescent standing on a short stem over its middle.
 * @returns its parts, standing on the origin
 */
function crescentCrown(): Part[] {
  // A long stem, so the crescent stands clear above the ring seen from above (the dev, 2026-12-01).
  const stem = 0.5
  return [
    ...crownRingParts(),
    { geometry: new CylinderGeometry(0.03, 0.03, stem, 8), colour: 'gold', at: [0, stem / 2, 0] },
    { geometry: crescentPlate(0.32), colour: 'gold', at: [0, stem, 0] },
  ]
}

/**
 * The mural crown: a ring of rampart, crenellated, four towers standing out of it — the heraldic sign of a city and its
 * own government, for the republics, which were cities (the dev, 2026-12-01; laurels set aside: Roman, not medieval).
 * @returns its parts, standing on the origin
 */
function muralCrown(): Part[] {
  const wall = 0.2
  const merlon = 0.07
  return [
    { geometry: band(0.42, CROWN_RADIUS, wall), colour: 'stone' },
    ...around(16, Math.PI / 16).map((angle): Part => ({
      geometry: new BoxGeometry(0.09, merlon, 0.08),
      colour: 'stone',
      at: onRing(angle, CROWN_RADIUS - 0.04, wall + merlon / 2),
      turn: angle,
    })),
    ...around(4).flatMap((angle): Part[] => [
      {
        geometry: new CylinderGeometry(0.1, 0.1, wall + 0.16, 10),
        colour: 'stone',
        at: onRing(angle, CROWN_RADIUS - 0.02, (wall + 0.16) / 2),
      },
      {
        geometry: new CylinderGeometry(0.115, 0.115, 0.04, 10),
        colour: 'stone',
        at: onRing(angle, CROWN_RADIUS - 0.02, wall + 0.18),
      },
    ]),
  ]
}

/** The princely ring's height: lower than the kings' band. */
const PRINCELY_RING_HEIGHT = 0.14

/**
 * One of the prince's crown's two arches, springing from its ring.
 * @param turn - its turn about the upright
 * @returns its part
 */
function princelyArch(turn: number): Part {
  return {
    geometry: new TorusGeometry(CROWN_RADIUS - 0.04, 0.035, 6, 24, Math.PI).scale(1, 0.85, 1),
    colour: 'gold',
    at: [0, PRINCELY_RING_HEIGHT, 0],
    turn,
  }
}

/**
 * The prince's crown: a low ring between two rows of pearls, closed by two crossing arches, a small gold orb where they
 * meet — chosen on the banners bench among three, « P3 » (the dev, 2026-12-01).
 * @returns its parts, standing on the origin
 */
function archedRing(): Part[] {
  return [
    ...beadedBand(PRINCELY_RING_HEIGHT, 0, 'pearl'),
    princelyArch(0),
    princelyArch(Math.PI / 2),
    { geometry: bead(0.08), colour: 'gold', at: [0, PRINCELY_RING_HEIGHT + 0.46, 0] },
  ]
}

/** The great helm's measures, in the crowns' units. */
const HELM = { radius: CROWN_RADIUS, height: 0.8, eyes: 0.64 } as const

/**
 * A point on the helm's front face, its surface's depth for a place across it.
 * @param x - across the face, from its middle
 * @param y - its height
 * @param out - how far it stands out of the surface
 * @returns the point
 */
function onFace(x: number, y: number, out = 0): [number, number, number] {
  return [x, y, Math.sqrt(Math.max(0, HELM.radius ** 2 - x * x)) + out]
}

/**
 * The great helm's shell: a steel barrel, its top a flat plate in a gold rim, a keel down its face.
 * @returns its parts
 */
function helmShell(): Part[] {
  const { radius, height } = HELM
  return [
    {
      geometry: new CylinderGeometry(radius, radius, height, 24),
      colour: 'steel',
      at: [0, height / 2, 0],
    },
    {
      geometry: new CylinderGeometry(radius * 0.9, radius, 0.07, 24),
      colour: 'steel',
      at: [0, height + 0.035, 0],
    },
    { geometry: band(radius - 0.02, radius + 0.025, 0.05, height - 0.03), colour: 'gold' },
    { geometry: band(radius - 0.02, radius + 0.025, 0.05, 0), colour: 'gold' },
    // The keel: the face drawn to an edge down its middle, as the helms of the 13th century were.
    {
      geometry: new BoxGeometry(0.09, height * 0.95, 0.09).rotateY(Math.PI / 4),
      colour: 'steel',
      at: onFace(0, height * 0.48, -0.02),
    },
  ]
}

/**
 * One of the breaths pierced in the helm's face.
 * @param x - across the face, from its middle
 * @param y - its height
 * @returns its part
 */
function breath(x: number, y: number): Part {
  return { geometry: bead(0.028), colour: 'door', at: onFace(x, y, -0.005) }
}

/**
 * The great helm's face: two eye slits either side of the keel, the gold cross that frames them, a band riveted at
 * the brow, the breaths pierced low on the right.
 * @returns its parts
 */
function helmFace(): Part[] {
  const { radius, height, eyes } = HELM
  const slit = (side: number): Part => ({
    geometry: new BoxGeometry(radius * 0.62, 0.075, 0.06),
    colour: 'door',
    at: onFace(side * radius * 0.4, height * eyes, -0.01),
    turn: side * 0.42,
  })
  return [
    slit(-1),
    slit(1),
    // The cross: down the keel, and across the face under the eyes.
    {
      geometry: new BoxGeometry(0.08, height * 0.9, 0.05),
      colour: 'gold',
      at: onFace(0, height * 0.46, 0.04),
    },
    { geometry: band(radius - 0.01, radius + 0.03, 0.07, height * eyes - 0.13), colour: 'gold' },
    // Rivets along the brow band.
    ...around(12).map((angle): Part => ({
      geometry: bead(0.022),
      colour: 'brass',
      at: onRing(angle, radius + 0.03, height * eyes - 0.095),
    })),
    ...[0.18, 0.3].flatMap((x) => [0.2, 0.3, 0.4].map((y) => breath(x, height * y))),
  ]
}

/**
 * The great helm: the knight's closed helm of the 12th and 13th centuries — the lord, a man of arms first (the dev,
 * 2026-12-01: the lordship wore the archbishop's orb and cross). A plain
 * barrel read as a bell, so it has the helm's own features (the dev, the same day: « travailler un peu ce casque »).
 * Its face turns to the reader, as the banner does.
 * @returns its parts, standing on the origin
 */
function greatHelm(): Part[] {
  return [...helmShell(), ...helmFace()]
}

/** Every finial, by name. */
export const FINIALS: Readonly<Record<FinialName, Finial>> = {
  closedCrown: { idea: 'la couronne fermée du Saint-Empire', parts: empireParts, scale: 0.5 },
  openCrown: { idea: 'la couronne ouverte des rois', parts: crownParts, scale: 0.42 },
  crescentCrown: {
    idea: 'l’anneau de la couronne, un croissant dessus',
    parts: crescentCrown,
    scale: 0.42,
  },
  // The ring of the kings' crown, its lilies taken off (the dev, 2026-12-01) — the crown with ball points before.
  crownRing: {
    idea: 'l’anneau de la couronne, sans ses fleurs de lys',
    parts: crownRingParts,
    scale: 0.34,
  },
  greatHelm: { idea: 'le heaume', parts: greatHelm, scale: 0.34 },
  // Larger than the duke's ring: at 0.34 it read as a dot over the panel (the dev's map, 2026-12-01, Cologne).
  archedRing: { idea: 'l’anneau fermé de deux arches', parts: archedRing, scale: 0.5 },
  muralCrown: {
    idea: 'la couronne murale, ses créneaux et ses tours',
    parts: muralCrown,
    scale: 0.34,
  },
  // The count's: the duke's ring, a little smaller (the dev, 2026-12-01).
  smallCrownRing: {
    idea: 'l’anneau de la couronne, plus petit',
    parts: crownRingParts,
    scale: 0.27,
  },
  crescent: {
    idea: 'le croissant',
    // On a rod over a bead, clear of the mast's tip.
    parts: () => [
      { geometry: bead(0.03), colour: 'gold', at: [0, 0.03, 0] },
      { geometry: new CylinderGeometry(0.012, 0.012, 0.14, 8), colour: 'gold', at: [0, 0.12, 0] },
      { geometry: crescentPlate(0.15), colour: 'gold', at: [0, 0.18, 0] },
    ],
    scale: 1,
  },
  orbCross: {
    idea: 'le globe et sa croix',
    parts: () => orbWith(0.1, 0.2, cross(0.16)),
    scale: 1,
  },
  // The archbishop's (the dev, 2026-12-01: « agrandis le symbole des archevêchés », then « grossis aussi la croix »):
  // larger than the march's, its cross larger on its orb, on a longer stem.
  largeOrbCross: {
    idea: 'le globe et sa grande croix, plus haut',
    parts: () => orbWith(0.1, 0.12, cross(0.22)),
    scale: 1.5,
  },
  orbCrescent: {
    idea: 'le globe et son croissant',
    parts: () => orbWith(0.1, 0.2, [{ geometry: crescentPlate(0.12), colour: 'gold' }]),
    scale: 1,
  },
  ball: {
    idea: 'la boule simple',
    parts: () => [{ geometry: bead(0.065), colour: 'gold', at: [0, 0.065, 0] }],
    scale: 1,
  },
  // The peoples (the dev, 2026-12-01: « juste une petite bille »): a bead smaller than the viscounty's ball.
  bead: {
    idea: 'une petite bille',
    parts: () => [{ geometry: bead(0.04), colour: 'gold', at: [0, 0.04, 0] }],
    scale: 1,
  },
}

/** Each degree's finial, for a rank that has none of its own. */
export const DEGREE_FINIALS: Readonly<Record<BannerDegree, FinialName>> = {
  6: 'closedCrown',
  5: 'openCrown',
  4: 'crownRing',
  3: 'orbCross',
  2: 'ball',
  1: 'bead',
}

/**
 * The ranks that wear a finial of their own, whatever their degree's (the dev, 2026-12-01). The march keeps its
 * degree's orb and its cross.
 */
export const RANK_FINIALS: Readonly<Record<string, FinialName>> = {
  caliphate: 'crescentCrown',
  sultanate: 'crescentCrown',
  imamate: 'crescent',
  emirate: 'orbCrescent',
  county: 'smallCrownRing',
  republic: 'muralCrown',
  principality: 'archedRing',
  lordship: 'greatHelm',
  archiepiscopal_lordship: 'largeOrbCross',
}

/**
 * The finial a territory's banner wears: its rank's own, or its degree's.
 * @param rank - the rank, as the year's file writes it
 * @param degree - its degree
 * @returns the finial's name
 */
export function finialOf(rank: string, degree: BannerDegree): FinialName {
  // Its own key only: a rank named like a key every object inherits (« constructor ») has no finial of its own.
  return Object.hasOwn(RANK_FINIALS, rank)
    ? (RANK_FINIALS[rank] ?? DEGREE_FINIALS[degree])
    : DEGREE_FINIALS[degree]
}
