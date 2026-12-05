/**
 * A year's fills cut on the relief's grid, **each filled polity's vertices carrying, at every display level, their signed
 * distance to the outline of the colour they wear there** — what the atlas's fill shader turns into the bands
 * (ATLAS-398, `data/vassalBand`). At a level, the polities wearing one colour — a suzerain's, its vassals in it — are
 * measured against their outline together, the limits between them cancelled: **a band runs along every edge of colour
 * the screen shows, and along no other** (ATLAS-603, the dev, 2026-11-30: *"il faut afficher les bandes partout … tu te
 * bases sur le zoom"*). Before, a polity was measured against its own outline and its realm's only, so a kingdom made of
 * its duchies (Germany in 1200) wore no band on its inner edges at the level that shows it.
 *
 * **Measured once per vertex, here, not per frame** — as a tribe's distance is (`tribePatches`). **Every filled polity is
 * measured** since the trial: the sovereigns wear a band too (`banded` means measured); a tribe is not filled, and is
 * not. **At a level where a region wears its own colour, against its own rings** — one claim, one region — so its band
 * runs along every edge of its ground: against its suzerain, against a foreign realm and along the sea, as
 * Illustrator's inner offset runs along the whole path; **where it wears a suzerain's, against the union** of the
 * regions wearing that colour, the limits between them cancelled.
 *
 * **Between two vertices the distance is interpolated** by the GPU, so the band's inner edge follows the true one to
 * within the straightness of a relief cell — the accuracy a tribe's band already has.
 */

import polygonClipping from 'polygon-clipping'

import { homageLevels } from '../data/homageLevels'
import { unfilledIds } from '../data/tribes'
import { BAND_REACH_KM } from '../data/vassalBand'
import { signedDistanceField } from '../geo/signedDistance'

import { applyBakedBands } from './bakedBands'
import { fillTriangles, fillTrianglesIn, prepareFill } from './fillTriangles'
import { indexFill } from './indexFill'

import type { BakedBands } from './bakedBands'
import type { FillGrid } from './fillTriangles'
import type { IndexedFill } from './indexFill'
import type { UvPoint } from '../data/coastlineSource'
import type { YearPolity } from '../data/yearFormat'
import type { GeoBounds } from '../geo/mercator'
import type { CellRange } from '../geo/tileGrid'
import type { Polygon } from 'polygon-clipping'

/** A polity's outline as the fills are cut from it — its rings in `(u, v)`, outer and holes alike. */
export interface FillRegion {
  /** The rings. */
  readonly rings: readonly (readonly UvPoint[])[]
  /** Whether it wears a band (`data/vassalBand`), its vertices then measured; absent, it does not. */
  readonly banded?: boolean
  /**
   * The polity whose colour it wears at each display level, level 0 first (`HomageLevels.ancestorAt`) — the regions
   * naming one polity at a level are measured against their outline together (ATLAS-603). Absent, the region is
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

/** What a year's fills are cut from: its regions, each saying whether it wears the band, and how the vassals are measured. */
export interface VassalBandCut {
  /** One region to cut per region of the year, in the same order. */
  readonly regions: FillRegion[]
  /** The year's frame and the reach of the distance (`BAND_REACH_KM`). */
  readonly band: FillBand
}

/**
 * A year's regions as the fills are cut from them: each one's rings, and whether its polity wears the band — read off
 * the registry (`isBandedVassal`), as the settling reads each region's depth, so the cut and the layer agree.
 * @param regions - the year's regions, each with the id of its polity
 * @param polities - the year's registry
 * @returns one region to cut per region, in the same order
 */
function bandedFillRegions(
  regions: readonly {
    readonly rings: FillRegion['rings']
    readonly polityId?: string | undefined
  }[],
  polities: readonly Pick<YearPolity, 'id' | 'suzerain' | 'rank'>[]
): FillRegion[] {
  // Every polity filled is measured since the sovereigns wear a band too (the dev's trial, 2026-11-09): the vassals and
  // the sovereigns, never a tribe, which is not filled. At each level, the colour it wears — the tints' own rule
  // (`authoredTintLevels`), so a band follows the very edge the colours draw.
  const tribes = unfilledIds(polities)
  const known = new Set(polities.map(({ id }) => id))
  const homage = homageLevels(polities)
  const levels = Array.from({ length: homage.deepest + 1 }, (_, level) => level)
  return regions.map(({ rings, polityId }) =>
    polityId !== undefined && known.has(polityId) && !tribes.has(polityId)
      ? { rings, banded: true, groups: levels.map((level) => homage.ancestorAt(polityId, level)) }
      : { rings }
  )
}

/**
 * What to cut a year's fills from, the vassals banded — the one place the atlas's two cuts (the page's, the worker's)
 * take their regions and their band from, so the two never differ.
 * @param regions - the year's regions, each with the id of its polity, in the order the fills are laid
 * @param polities - the year's registry
 * @param bounds - the year's frame, which is the relief's
 * @returns the regions to cut and the band to measure them with
 */
export function vassalBandCut(
  regions: readonly {
    readonly rings: FillRegion['rings']
    readonly polityId?: string | undefined
  }[],
  polities: readonly Pick<YearPolity, 'id' | 'suzerain' | 'rank'>[],
  bounds: GeoBounds
): VassalBandCut {
  return {
    regions: bandedFillRegions(regions, polities),
    band: { bounds, reachKm: BAND_REACH_KM },
  }
}

/**
 * The outline of several regions together, in `(u, v)`: each region's rings even-odd, the regions united — so the
 * limits a sovereign shares with its vassals vanish, and the realm's frontier remains.
 * @param members - the realm's regions
 * @returns the rings of their union, outer and holes alike
 */
function unionRings(members: readonly FillRegion[]): UvPoint[][] {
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
 * @param only - the regions to measure, by index — those whose baked distances did not match (ATLAS-407); all the banded
 *   ones when absent
 * @returns the fills, a banded one with its `levelKm`; the others as they came
 * @throws when the fills and the regions do not pair up — one fill per region is the cut's contract, so a defect
 */
export function measureVassalBands(
  fills: readonly IndexedFill[],
  regions: readonly FillRegion[],
  band: FillBand,
  only?: ReadonlySet<number>
): IndexedFill[] {
  if (fills.length !== regions.length)
    throw new Error(
      `vassal bands: ${String(fills.length)} fills for ${String(regions.length)} regions`
    )
  const wanted = (index: number): boolean => only === undefined || only.has(index)
  const measure = bandMeasure(regions, band)
  return fills.map((fill, index) => (wanted(index) ? measure(fill, index) : fill))
}

/**
 * How a year's fills are measured for their bands: the distances made once for the year — one per set of regions
 * wearing one colour, whatever the level it is met at, and only when a fill asks for it — and kept, so the fills of a
 * year's every tile are measured against the same ones (ATLAS-638).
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
 * Each level's groups: the banded regions wearing one colour there, by the polity whose colour it is.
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
 * The group a region belongs to at a level: the polity whose colour it wears there, or — past the levels it names, or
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
 * Cut a year's fills on the relief's grid, their vertices shared, and — given a band — the vassals measured: the one
 * cut both the worker and the page run (`inlineCompute`, the atlas's `mapFillLayer`).
 * @param regions - the polities' outlines, in the order the fills are laid, each saying whether it wears the band
 * @param grid - the relief's subdivision
 * @param band - the frame and the reach the vassals are measured with; `null` measures none
 * @param baked - the distances the build measured (ATLAS-407), laid instead of measuring — a polity whose cut differs
 *   from the build's measured here, it alone; `null` on the dev server, which has no build and measures
 * @returns each region's fill, a banded one with its distances when a band is given
 * @throws what {@link applyBakedBands} throws — distances written for another cut, a defect
 */
export function cutYearFills(
  regions: readonly FillRegion[],
  grid: FillGrid,
  band: FillBand | null,
  baked: BakedBands | null = null
): IndexedFill[] {
  const fills = fillTriangles(regions, grid).map((fill) => indexFill(fill))
  if (band === null) return fills
  if (baked === null) return measureVassalBands(fills, regions, band)
  const laid = applyBakedBands(fills, regions, grid, baked)
  if (laid.unmatched.length === 0) return laid.fills
  // Node and the browser round the projection apart in its last digit, which can move a vertex of the cut: those
  // polities are measured here, exactly, the rest laid from the build (CORE-412 would make this needless).
  console.warn(
    `[atlas] bands: ${String(laid.unmatched.length)} of ${String(regions.filter((region) => region.banded === true).length)} polities measured here — their cut differs from the build's by a rounding`
  )
  return measureVassalBands(laid.fills, regions, band, new Set(laid.unmatched))
}

/** A year's fills made ready to be cut tile by tile (ATLAS-638). */
export interface YearFillTiles {
  /** The grid the year was prepared on: a tile's block of cells is one of its. */
  readonly grid: FillGrid
  /** Whether the year was prepared with a band — its banded fills come measured; `false` and none carries a distance. */
  readonly measured: boolean
  /**
   * Cut a block of the relief's cells — a tile's.
   * @param cells - the block, inside the grid
   * @param baked - the tile's distances as the build measured them (`bakedTileBands`), laid instead of measuring — a
   *   polity whose cut differs from the build's measured here, it alone; `null` or absent where nothing is baked, and
   *   every banded polity is measured
   * @returns one fill per region, in the regions' order — empty for a region that holds nothing there — a banded one
   *   with its distances when the year was prepared with a band
   * @throws RangeError when the block leaves the grid (`fillTrianglesIn`); and what `applyBakedBands` throws —
   *   distances written for another grid or another count of polities, a defect
   */
  cutTile: (cells: CellRange, baked?: BakedBands | null) => IndexedFill[]
  /**
   * How many fills were measured here though the build had measured their tile — their cut differs from the build's by
   * a rounding (`bakedBands`, CORE-412). For the caller to say once a year, never once a tile.
   * A tile handed no distances — the dev server's, or one the build filed as holding nothing — is measured whole and
   * counts for nothing here.
   * @returns the count since the year was prepared
   */
  measuredDespiteBuild: () => number
}

/**
 * Make a year's fills ready to be cut tile by tile: every outline prepared once, and the bands' distances made once
 * for the year and shared by its tiles. **A tile's fills are the whole cut's, for the triangles of that tile**: the
 * same triangles (`fillTrianglesIn`), and each vertex's distances a function of where it stands alone — so two tiles
 * meet with no seam, in the shape as in the band.
 * @param regions - the polities' outlines, in the order the fills are laid, each saying whether it wears the band
 * @param grid - the relief's subdivision
 * @param band - the frame and the reach the bands are measured with; `null` measures none
 * @returns the year, ready for its tiles
 */
export function prepareYearFills(
  regions: readonly FillRegion[],
  grid: FillGrid,
  band: FillBand | null
): YearFillTiles {
  const prepared = regions.map((region) => prepareFill(region, grid))
  const measure = band === null ? null : bandMeasure(regions, band)
  let despiteBuild = 0
  return {
    grid,
    measured: measure !== null,
    cutTile(cells: CellRange, baked: BakedBands | null = null): IndexedFill[] {
      const fills = prepared.map((outline) => indexFill(fillTrianglesIn(outline, grid, cells)))
      if (measure === null) return fills
      if (baked === null) return fills.map((fill, index) => measure(fill, index))
      // The build's distances where the tile's cut is the build's; measured here, exactly, where a rounding moved it.
      const laid = applyBakedBands(fills, regions, grid, baked)
      if (laid.unmatched.length === 0) return laid.fills
      despiteBuild += laid.unmatched.length
      const moved = new Set(laid.unmatched)
      return laid.fills.map((fill, index) => (moved.has(index) ? measure(fill, index) : fill))
    },
    measuredDespiteBuild: () => despiteBuild,
  }
}
