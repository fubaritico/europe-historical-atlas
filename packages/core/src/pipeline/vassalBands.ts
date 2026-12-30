/**
 * A year's fills cut on the relief's grid, **each filled territory's vertices carrying, at every display level, their signed
 * distance to the outline of the colour they wear there** — what the atlas's fill shader turns into the bands
 * (ATLAS-398, `data/vassalBand`). At a level, the territories wearing one colour — a suzerain's, its vassals in it — are
 * measured against their outline together, the limits between them cancelled: **a band runs along every edge of colour
 * the screen shows, and along no other** (ATLAS-603, the dev, 2026-11-30: *"il faut afficher les bandes partout … tu te
 * bases sur le zoom"*). Before, a territory was measured against its own outline and its realm's only, so a kingdom made of
 * its duchies (Germany in 1200) wore no band on its inner edges at the level that shows it.
 *
 * **Measured once per vertex, here, not per frame** — as a tribe's distance is (`tribePatches`). **Every filled territory is
 * measured** since the trial: the sovereigns wear a band too (`banded` means measured); a tribe is not filled, and is
 * not. **At a level where a region wears its own colour, against its own rings** — one claim, one region — so its band
 * runs along every edge of its ground: against its suzerain, against a foreign realm and along the sea, as
 * Illustrator's inner offset runs along the whole path; **where it wears a suzerain's, against the union** of the
 * regions wearing that colour, the limits between them cancelled.
 *
 * **Between two vertices the distance is interpolated** by the GPU, so the band's inner edge follows the true one to
 * within the straightness of a relief cell — the accuracy a tribe's band already has.
 *
 * **Since 2026-12-14 the countries are image tiles** (ATLAS-635, `imageTiles`), their bands painted at the bake: what
 * this cut lays now is the overlaps' hatches (`hatchBuffers`), the pieces the same realms contest at a level one group.
 */

import polygonClipping from 'polygon-clipping'

import { signedDistanceField } from '../geo/signedDistance'

import { fillTriangles } from './fillTriangles'
import { indexFill } from './indexFill'

import type { FillGrid } from './fillTriangles'
import type { IndexedFill } from './indexFill'
import type { UvPoint } from '../data/coastlineSource'
import type { GeoBounds } from '../geo/mercator'
import type { Polygon } from 'polygon-clipping'

/** A territory's outline as the fills are cut from it — its rings in `(u, v)`, outer and holes alike. */
export interface FillRegion {
  /** The rings. */
  readonly rings: readonly (readonly UvPoint[])[]
  /** Whether it wears a band (`data/vassalBand`), its vertices then measured; absent, it does not. */
  readonly banded?: boolean
  /**
   * The territory whose colour it wears at each display level, level 0 first (`HomageLevels.ancestorAt`) — the regions
   * naming one territory at a level are measured against their outline together (ATLAS-603). Absent, the region is
   * measured against its own outline, one level.
   */
  readonly groups?: readonly string[]
}

/** What the vassals' band is measured with (ATLAS-398): the frame the rings were projected against, and the reach. */
export interface FillBand {
  /** The frame — the year's, which is the DEM's. */
  readonly bounds: GeoBounds
  /** How deep the distance is computed, km — `BAND_REACH_KM`, handed in. */
  readonly reachKm: number
}

/**
 * The outline of several regions together, in `(u, v)`: each region's rings even-odd, the regions united — so the
 * limits a sovereign shares with its vassals vanish, and the realm's frontier remains.
 * @param members - the realm's regions
 * @returns the rings of their union, outer and holes alike
 */
export function unionRings(members: readonly Pick<FillRegion, 'rings'>[]): UvPoint[][] {
  const shapes = members.flatMap(({ rings }) => {
    const polygons: Polygon[] = rings
      .filter((ring) => ring.length >= 3)
      .map((ring) => [ring.map(({ u, v }): [number, number] => [u, v])])
    const [first, ...rest] = polygons
    return first === undefined ? [] : [polygonClipping.xor(first, ...rest)]
  })
  const [first, ...rest] = shapes
  if (first === undefined) return []
  return polygonClipping
    .union(first, ...rest)
    .flatMap((polygon) => polygon.map((ring) => ring.map(([u, v]) => ({ u, v }))))
}

/**
 * Measure every vertex of a fill against a distance.
 * @param fill - the fill
 * @param distance - the signed distance
 * @returns one distance per vertex, km
 */
function measured(fill: IndexedFill, distance: (u: number, v: number) => number): Float32Array {
  const count = Math.floor(fill.vertices.length / 2)
  const km = new Float32Array(count)
  for (let vertex = 0; vertex < count; vertex++) {
    // Indices the loop keeps in range (`noUncheckedIndexedAccess`): the `NaN` never stands in for anything.
    km[vertex] = distance(
      fill.vertices[2 * vertex] ?? Number.NaN,
      fill.vertices[2 * vertex + 1] ?? Number.NaN
    )
  }
  return km
}

/**
 * Each banded region's vertices measured, at every display level, against the outline of the regions wearing its colour
 * there (ATLAS-603) — its own outline where it wears its own colour. A group met at several levels is measured once.
 * @param fills - each region's fill, in the regions' order (`indexFill`)
 * @param regions - the regions, their rings, whether they wear the band, and the colour they wear at each level
 * @param band - the frame the rings were projected against, and how deep the distance is computed
 * @returns the fills, a banded one with its `levelKm`; the others as they came
 * @throws when the fills and the regions do not pair up — one fill per region is the cut's contract, so a defect
 */
export function measureVassalBands(
  fills: readonly IndexedFill[],
  regions: readonly FillRegion[],
  band: FillBand
): IndexedFill[] {
  if (fills.length !== regions.length)
    throw new Error(
      `vassal bands: ${String(fills.length)} fills for ${String(regions.length)} regions`
    )
  const measure = bandMeasure(regions, band)
  return fills.map((fill, index) => measure(fill, index))
}

/**
 * How fills are measured for their bands: the distances made once — one per set of regions wearing one colour, whatever
 * the level it is met at, and only when a fill asks for it.
 * @param regions - the regions, their rings, whether they wear the band, and the colour they wear at each level
 * @param band - the frame the rings were projected against, and how deep the distance is computed
 * @returns the measure: a region's fill and its index in, the fill with its `levelKm` out — as it came for a region
 *   that wears no band
 */
function bandMeasure(
  regions: readonly FillRegion[],
  band: FillBand
): (fill: IndexedFill, index: number) => IndexedFill {
  const members = groupsByLevel(regions)
  // One distance per set of members, whatever the level it is met at: a sovereign alone is measured once.
  const fields = new Map<string, (u: number, v: number) => number>()
  const fieldOf = (indices: readonly number[]): ((u: number, v: number) => number) => {
    const key = indices.join(',')
    const known = fields.get(key)
    if (known !== undefined) return known
    const rings =
      indices.length === 1
        ? (regions[indices[0] ?? -1]?.rings ?? [])
        : unionRings(indices.flatMap((index) => regions[index] ?? []))
    const field = signedDistanceField(rings, band.bounds, band.reachKm)
    fields.set(key, field)
    return field
  }
  return (fill, index) => {
    const region = regions[index]
    if (region?.banded !== true) return fill
    // A field met at several levels — a sovereign's own at every one, a vassal's own past its depth — measured once: the
    // vertices are what costs, not the fields (1200: 6.7 s of bands where each level was measured, ATLAS-603).
    const byField = new Map<(u: number, v: number) => number, Float32Array>()
    const levelKm = members.map((byGroup, level) => {
      const field = fieldOf(byGroup.get(groupAt(region, index, level)) ?? [index])
      const known = byField.get(field)
      if (known !== undefined) return known
      const km = measured(fill, field)
      byField.set(field, km)
      return km
    })
    return { ...fill, levelKm }
  }
}

/**
 * Each level's groups: the banded regions wearing one colour there, by the territory whose colour it is.
 * @param regions - the regions, whether they wear the band and the colour they wear at each level
 * @returns one map a level, level 0 first, from a group's key to its regions' indices
 */
function groupsByLevel(regions: readonly FillRegion[]): Map<string, number[]>[] {
  const banded = regions.flatMap((region, index) => (region.banded === true ? [index] : []))
  const depth = Math.max(1, ...regions.map(({ groups }) => groups?.length ?? 1))
  return Array.from({ length: depth }, (_, level) => {
    const byGroup = new Map<string, number[]>()
    for (const index of banded) {
      const key = groupAt(regions[index], index, level)
      const list = byGroup.get(key)
      if (list === undefined) byGroup.set(key, [index])
      else list.push(index)
    }
    return byGroup
  })
}

/**
 * The group a region belongs to at a level: the territory whose colour it wears there, or — past the levels it names, or
 * naming none — the region itself.
 * @param region - the region
 * @param index - its index, standing for itself
 * @param level - the display level
 * @returns the group's key
 */
function groupAt(region: FillRegion | undefined, index: number, level: number): string {
  const groups = region?.groups
  const named = groups === undefined ? undefined : (groups[level] ?? groups.at(-1))
  return named === undefined ? `#${String(index)}` : `@${named}`
}

/**
 * Cut fills on the relief's grid, their vertices shared, and — given a band — the banded ones measured: what lays the
 * overlaps' hatches (`hatchBuffers`).
 * @param regions - the outlines, in the order the fills are laid, each saying whether it wears the band
 * @param grid - the relief's subdivision
 * @param band - the frame and the reach the banded regions are measured with; `null` measures none
 * @returns each region's fill, a banded one with its distances when a band is given
 */
export function cutYearFills(
  regions: readonly FillRegion[],
  grid: FillGrid,
  band: FillBand | null
): IndexedFill[] {
  const fills = fillTriangles(regions, grid).map((fill) => indexFill(fill))
  if (band === null) return fills
  return measureVassalBands(fills, regions, band)
}
