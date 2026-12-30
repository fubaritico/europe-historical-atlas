/**
 * What the tribe layer draws for each tribe: the ground its colour can touch, cut into triangles lying on
 * the relief, and each vertex's signed distance to the tribe's outline (ATLAS-258).
 *
 * **The ground is the tribe's box grown by the reach** (`TRIBE_FEATHER_REACH_KM`): an outset fade spills up
 * to the width past the outline, and the width can be dragged up to the reach without a rebuild. The box is
 * cut by `fillTriangles`, the fills' own cutting, so every triangle lies in one plane of the relief and is
 * laid on it as a fill is.
 *
 * **Its vertices are shared** (`indexFill`, as the fills' since ATLAS-333): the box's triangles meet on the grid's
 * nodes, six to a node — 2.07 million vertices for 1400's eleven tribes, 350,551 distinct (measured 2026-12-15). Shared,
 * each is measured, written in the build's file, laid on the relief and uploaded once.
 *
 * **The distance is computed once per vertex, here, not per frame**: the ramp that turns it into an opacity
 * runs in the shader, so switching inset and outset, or dragging the width, rewrites a uniform only.
 *
 * **Beside it, what cuts an outset spill** (`tribeOpacity`, the dev's *« si ça déborde, c'est pas bon »*):
 * each vertex's signed distance to every other territory's ground, and whether it is land. A distance rather
 * than an in-or-out flag, so the shader cuts where the interpolated distance crosses zero — on the
 * neighbour's outline — instead of fading over a cell of the neighbour's ground.
 *
 * Kept apart from the layer because it takes data and returns data: the layer only uploads it. In core since
 * 2026-11-08 (ATLAS-333) so the compute's worker measures it: 559 ms of the main thread for 1100's four tribes.
 */

import { TRIBE_4_ROUND_KM } from '../data/tribes'
import { roundedDistanceField } from '../geo/roundedDistance'
import { paddedBox, signedDistanceField, unionDistanceField } from '../geo/signedDistance'
import { hexToRgb } from '../utils/color'

import { fillTriangles } from './fillTriangles'
import { indexFill } from './indexFill'

import type { FillGrid } from './fillTriangles'
import type { UvPoint } from '../data/coastlineSource'
import type { LandMask } from '../data/landMask'
import type { MarkedTribeStyle, TribeStyle } from '../data/tribes'
import type { GeoBounds } from '../geo/mercator'
import type { SignedDistance } from '../geo/signedDistance'
import type { RgbColor } from '../utils/color'

/** A tribe as the patches are measured from: its id, its colour and its rings. */
export interface TribeOutline {
  /** The tribe's id — so its spill is cut over every territory's ground but its own. */
  readonly territory: string
  /** The `#rrggbb` the tribe would have been filled in. */
  readonly colour: string
  /** Its rings, outer and holes alike, in grid coordinates. */
  readonly rings: readonly (readonly UvPoint[])[]
  /** An outlined tribe's rim (CARTO-439) or a tribe's margin (CARTO-447); absent for a confederation's band. */
  readonly style?: MarkedTribeStyle
  /** The display level it is drawn as a tribe from (ATLAS-828); absent for one drawn so at every level. */
  readonly shownFrom?: number
  /** The display level it gives way at, its vassal peoples then drawn apart; absent for one that lasts. */
  readonly shownUntil?: number
}

/** One tribe, ready to upload. */
export interface TribePatch {
  /** Its colour. */
  tint: RgbColor
  /** The distinct vertices of the triangles covering its grown box, flat `u, v` — `indexFill` of `fillTriangles`' output. */
  vertices: Float32Array
  /** Three indices into `vertices` per triangle. */
  indices: Uint32Array
  /** Each vertex's signed distance to its outline, in km, negative inside — one per vertex. */
  distances: Float32Array
  /** Each vertex's signed distance to every other territory's ground, km, negative inside it — one per vertex. */
  claimed: Float32Array
  /** Each vertex's land: `1` dry, `0` wet — one per vertex. */
  land: Float32Array
  /** How its limit is drawn: a confederation's band, an outlined tribe's rim or a tribe's margin (CARTO-447). */
  style: TribeStyle
  /** The display level it is drawn from — `0` for every one; before it, a vassal tribe is in its suzerain's fill. */
  shownFrom: number
  /** The display level it gives way at — `null` when it lasts. */
  shownUntil: number | null
}

/** Everyone's ground, for the cut: each region's territory and rings. */
export interface ClaimedGround {
  /** The territory's id, or `undefined` for a region that names none. */
  territoryId?: string | undefined
  /** Its rings, in grid coordinates. */
  rings: readonly (readonly UvPoint[])[]
}

/** What the patches are measured against. */
export interface TribeGround {
  /** Every region of the year — the tribe's own are left out of its cut by id. */
  claims: readonly ClaimedGround[]
  /** Which ground is dry — the land mask, or its documented fallback. */
  land: Pick<LandMask, 'isLand'>
  /** The frame the rings were projected against — the year's, which is the DEM's. */
  bounds: GeoBounds
  /** The relief's subdivision. */
  grid: FillGrid
  /** How far past the outline the patch extends, and the outline's distance is computed to. */
  reachKm: number
  /**
   * How far a neighbour's ground is measured past its outline, beyond which every point reads as free — the editor's
   * `CLAIM_CUT_REACH_KM`, handed in: the compute knows nothing of the editor.
   */
  claimReachKm: number
  /**
   * Whether the colour may spill past the outline — `outset` alone. Without it the patch is the tribe's own box and no
   * other territory's ground is measured: that measure cost 5 s for the Kimek-Kipchak on the dev's 1100 (2026-11-02).
   */
  spill: boolean
}

/**
 * The distance a people's limit is drawn from: rounded inside for tribe 4, plain for any other.
 * @param tribe - its rings and its style
 * @param ground - the frame and the reach
 * @returns the signed distance to its outline
 */
function distanceOf(
  tribe: Pick<TribeOutline, 'rings' | 'style'>,
  ground: Pick<TribeGround, 'bounds' | 'reachKm'>
): SignedDistance {
  const { bounds, reachKm } = ground
  return tribe.style === 'wide'
    ? roundedDistanceField(tribe.rings, bounds, reachKm, TRIBE_4_ROUND_KM)
    : signedDistanceField(tribe.rings, bounds, reachKm)
}

/**
 * A tribe's box cut into triangles lying on the relief, as the fills are.
 * @param box - the box, in grid coordinates
 * @param grid - the relief's subdivision
 * @returns the triangles, flat `u, v`
 * @throws when the box was cut into nothing — `fillTriangles` hands back one list per region given: a missing one is a
 *   defect, said, not drawn empty
 */
function cutBox(
  box: NonNullable<ReturnType<typeof paddedBox>>,
  grid: FillGrid
): ReturnType<typeof fillTriangles>[number] {
  const ring = [
    { u: box.u0, v: box.v0 },
    { u: box.u1, v: box.v0 },
    { u: box.u1, v: box.v1 },
    { u: box.u0, v: box.v1 },
  ]
  const cut = fillTriangles([{ rings: [ring] }], grid)[0]
  if (cut === undefined) throw new Error('tribe patches: the tribe box was cut into nothing')
  return cut
}

/**
 * How and when a tribe is drawn, what it leaves unsaid filled in.
 * @param tribe - its style and its levels
 * @returns absent, a confederation's band — the look every tribe had before CARTO-447 — drawn at every level
 */
function lookOf(
  tribe: Pick<TribeOutline, 'style' | 'shownFrom' | 'shownUntil'>
): Pick<TribePatch, 'style' | 'shownFrom' | 'shownUntil'> {
  const { style = 'band', shownFrom = 0, shownUntil = null } = tribe
  return { style, shownFrom, shownUntil }
}

/**
 * Every tribe's patch.
 * @param tribes - each tribe's rings and colour, in grid coordinates
 * @param ground - everyone's ground, the land, the frame, the grid and the reach
 * @returns one patch per tribe with any ground; a tribe with no ring point has none
 */
export function tribePatches(tribes: readonly TribeOutline[], ground: TribeGround): TribePatch[] {
  const { claims, land, bounds, grid, reachKm, claimReachKm, spill } = ground
  return tribes.flatMap((tribe) => {
    const { territory, colour, rings } = tribe
    // The tribe's box, grown by the reach; a tribe with no ring point has none.
    const box = paddedBox(rings, bounds, spill ? reachKm : 0)
    if (box === null) return []
    // The distance fields: to the tribe's own outline, and to every other territory's ground.
    const distance = distanceOf(tribe, ground)
    // Nobody's ground is in the way of a colour that stays inside: every point reads as free, never measured.
    const claimedAt = spill
      ? unionDistanceField(
          claims.filter((claim) => claim.territoryId !== territory).map((claim) => claim.rings),
          bounds,
          claimReachKm,
          box
        )
      : (): number => claimReachKm
    // Sample both fields, and the land, at every distinct vertex.
    const { vertices, indices } = indexFill(cutBox(box, grid))
    const count = Math.floor(vertices.length / 2)
    const distances = new Float32Array(count)
    const claimed = new Float32Array(count)
    const dry = new Float32Array(count)
    for (let vertex = 0; vertex < count; vertex++) {
      const u = vertices[2 * vertex] ?? 0
      const v = vertices[2 * vertex + 1] ?? 0
      distances[vertex] = distance(u, v)
      claimed[vertex] = claimedAt(u, v)
      dry[vertex] = land.isLand(u, v) ? 1 : 0
    }
    return [
      {
        tint: hexToRgb(colour),
        vertices,
        indices,
        distances,
        claimed,
        land: dry,
        ...lookOf(tribe),
      },
    ]
  })
}
