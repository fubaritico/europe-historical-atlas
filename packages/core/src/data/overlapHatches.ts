/**
 * A year's overlaps as the atlas hatches them (ATLAS-399): each piece of common ground in the map's `(u, v)`, with the
 * colours of the territories covering it, one stripe each in turn — as the Cartographer paints them (CARTO-364).
 *
 * The ground is the one `yearOverlaps` computes, in longitude and latitude, projected on the year's frame like the
 * outlines the fills are cut from (`toRegionPayload`), so a hatched piece lies exactly where the fills overlapped.
 */

import { latitudeToVertical, longitudeToHorizontal } from '../geo/mercator'
import { hexToRgb } from '../utils/color'

import type { UvPoint } from './coastlineSource'
import type { OverlapRefusal, YearOverlaps } from './yearOverlaps'
import type { GeoBounds } from '../geo/mercator'
import type { RgbColor } from '../utils/color'

/** One piece of common ground, ready to be cut and hatched. */
export interface OverlapHatch {
  /** The territories covering it, two at least, in the order their stripes take turns. */
  readonly territories: readonly string[]
  /**
   * One colour per territory, in the same order — `null` for a territory drawn with no fill, whose stripe is left empty: the
   * other's stripes over the bare relief (CORE-486, the dev, 2026-11-19: the Karelians half Novgorod's, half no one's).
   */
  readonly colours: readonly (RgbColor | null)[]
  /** Its rings in `(u, v)`, even-odd — outer rings and holes alike, as a fill's. */
  readonly rings: UvPoint[][]
  /**
   * The depth of homage of the first territory with a painted stripe that wears the vassals' band (ATLAS-398); `0` when
   * none does, a piece of sovereigns banded as sovereigns. An uncoloured territory's empty stripe never chooses it
   * (CORE-486). The dev, 2026-11-09: a contested vassal keeps its band at the zoom, as any vassal.
   */
  readonly bandDepth: number
}

/** A year's hatches, and what the geometry refused on the way. */
export interface YearHatches {
  /** The pieces to hatch. */
  readonly hatches: OverlapHatch[]
  /** The shapes and pairs left unhatched because the geometry refused them — the caller says them. */
  readonly refused: OverlapRefusal[]
}

/** What the stripes are painted from — one shape for the atlas and the Cartographer (CORE-486). */
export interface PaintedTerritories {
  /** Every coloured territory's colour (hex), by id. */
  readonly colours: ReadonlyMap<string, string>
  /** The territories drawn with no fill (`uncolouredIds`): each lays an empty stripe. */
  readonly uncoloured: ReadonlySet<string>
}

/**
 * A piece's stripes, from its territories — **one rule for the atlas and the Cartographer** (CORE-486, review ARCH-001): a
 * territory's colour; `null` for a territory drawn with no fill, whose stripe is left empty, the bare relief showing; and
 * aside, the territories that are neither — a defect, each application saying it its own way.
 * @param territories - the territories covering the piece, in the order their stripes take turns
 * @param painted - every coloured territory's colour (hex), by id, and the territories drawn with no fill
 * @param painted.colours - the colours
 * @param painted.uncoloured - the territories drawn with no fill (`uncolouredIds`)
 * @returns the stripes' inks, in order, and the territories with no colour that are not uncoloured
 */
export function stripeInks(
  territories: readonly string[],
  painted: PaintedTerritories
): { inks: (string | null)[]; missing: string[] } {
  const inks: (string | null)[] = []
  const missing: string[] = []
  for (const territory of territories) {
    const hex = painted.uncoloured.has(territory) ? null : painted.colours.get(territory)
    if (hex === undefined) missing.push(territory)
    else inks.push(hex)
  }
  return { inks, missing }
}

/**
 * Whether a piece is hatched: two stripes at least, one of them painted — a piece of uncoloured territories alone shows
 * nothing of anyone.
 * @param inks - its stripes' inks, `null` for an empty one
 * @returns whether it is hatched
 */
export function isHatched(inks: readonly (string | null)[]): boolean {
  return inks.length >= 2 && inks.some((ink) => ink !== null)
}

/**
 * A year's overlaps, projected on its frame and given their territories' colours.
 * @param overlaps - the year's overlaps — computed now (`yearOverlaps`) or at the build (`bakedOverlaps`)
 * @param bbox - the frame its anchors are projected against — the DEM's
 * @param painted - every coloured territory's colour, by id, and the territories drawn with no fill
 * @param painted.colours - `territoryColours` of the year
 * @param painted.uncoloured - `uncolouredIds` of the year: an uncoloured territory lays an empty stripe (CORE-486), and a
 *   piece with no colour at all is not hatched — as the Cartographer does
 * @param bandDepthOf - a territory's depth of homage when it wears the vassals' band, `0` otherwise
 * @returns the pieces to hatch, and the refusals
 * @throws when a territory covering a piece has no colour and is not uncoloured — `territoryColours` colours every other
 *   territory, so a defect
 */
export function overlapHatches(
  overlaps: YearOverlaps,
  bbox: GeoBounds,
  painted: PaintedTerritories,
  bandDepthOf: (territory: string) => number
): YearHatches {
  const { pieces, refused } = overlaps
  const hatches = pieces
    .flatMap(({ territories, area }) => {
      const { inks, missing } = stripeInks(territories, painted)
      if (missing.length > 0)
        throw new Error(`[atlas] the overlap's territory "${String(missing[0])}" has no colour`)
      return isHatched(inks) ? [{ territories, area, inks }] : []
    })
    .map(({ territories, area, inks }) => ({
      territories,
      colours: inks.map((hex) => (hex === null ? null : hexToRgb(hex))),
      // The band is a painted stripe's: an uncoloured territory orders the stripes but never chooses the depth.
      bandDepth:
        territories
          .filter((_, index) => inks[index] !== null)
          .map(bandDepthOf)
          .find((depth) => depth > 0) ?? 0,
      // Every ring of every polygon in one list: the cut's even-odd rule makes the holes holes.
      rings: area.flatMap((polygon) =>
        polygon.map((ring) =>
          ring.map(([longitude, latitude]) => ({
            u: longitudeToHorizontal(longitude, bbox),
            v: latitudeToVertical(latitude, bbox),
          }))
        )
      ),
    }))
  return { hatches, refused }
}
