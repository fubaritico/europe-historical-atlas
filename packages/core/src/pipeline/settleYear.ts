/**
 * An authored year settled for the atlas: its colours, its tints at every level of homage, its exact border lines and
 * its tribes — all data in, data out, so it runs in the worker beside the cuts (ATLAS-333: 60 to 385 ms of the page in
 * Chrome on a change of year, before it moved). Moved whole from the atlas's `loading/yearBorders`; the atlas writes
 * what it returns into its sources.
 *
 * **A tribe is drawn as in the Cartographer** (`editor/tribes`): no fill, no borders, its colour fading at its limit.
 * Its tint is dropped, and its ground returned apart, in its colour, for the tribe layer. **A tribe that owes homage is a
 * vassal like any other from afar** (ATLAS-828): it keeps its suzerain's tint until the level it is drawn as a tribe from
 * (`peopleShownFrom`). **A people that owes homage to another people is one ground with it from afar** (`peopleStages`).
 *
 * **Homage as a level of detail** (ATLAS-253): the tints come by level — a vassal in its suzerain's colour from afar —
 * and the border groups carry their split level. The homage is read once and handed to both. The deepest level is
 * the editor's own colours, so fully zoomed in the map is the one it was before levels.
 *
 * **A vassal's band** (ATLAS-398): each region's depth of homage when it wears the band, read off the same homage — what
 * the fill shader reveals the band by, as it reveals the vassal's colour.
 *
 * **The overlaps** (ATLAS-399): the common ground of territories whose outlines overlap, in their colours, for the hatching
 * — the Cartographer's computation, ~1.3 s a year, here off the page.
 */

import { exactBordersOf } from '../data/atlasBorders'
import { homageLevels } from '../data/homageLevels'
import { overlapHatches } from '../data/overlapHatches'
import { authoredTintLevels, territoryColours, uncolouredIds } from '../data/territoryColours'
import { peopleShownFrom, tribeStyleOf, unfilledIds } from '../data/tribes'
import { bandDepthOf, bandedVassalIds, regionBandDepths } from '../data/vassalBand'
import { openYearDocument } from '../data/yearDocument'
import { yearOverlaps } from '../data/yearOverlaps'

import { overlapsKey } from './bakedOverlaps'
import { drawnPeoples, peopleStages } from './peopleStages'
import { unionRings } from './vassalBands'

import type { BakedOverlaps } from './bakedOverlaps'
import type { AtlasInk } from '../data/atlasBorders'
import type { BorderPattern } from '../data/borderStyles'
import type { UvPoint } from '../data/coastlineSource'
import type { HomageLevels } from '../data/homageLevels'
import type { LandMask } from '../data/landMask'
import type { OverlapHatch } from '../data/overlapHatches'
import type { RegionBorders } from '../data/regionBorders'
import type { Region } from '../data/regionSource'
import type { MarkedTribeStyle } from '../data/tribes'
import type { AuthoredYear } from '../data/yearFormat'
import type { OverlapRefusal } from '../data/yearOverlaps'
import type { GeoBounds } from '../geo/mercator'
import type { RgbColor } from '../utils/color'

/** A region as the settling reads it: whose it is, and its rings. */
export type SettleRegion = Pick<Region, 'territoryId' | 'rings'>

/** What an authored year is settled from. */
export interface SettleRequest {
  /** The year's three files. */
  readonly year: AuthoredYear
  /** The frame its anchors are projected against. */
  readonly bbox: GeoBounds
  /** Its regions, in the order the fills are laid, each with the id of its territory. */
  readonly regions: readonly SettleRegion[]
  /** The automatic palette the year's colours are chosen from. */
  readonly palette: readonly [string, ...string[]]
  /**
   * The year's overlaps computed at the build, when the site holds a file for it (`bakedOverlaps`): taken when its key
   * is this year's — checked here, off the page (~13 ms a year) — computed here otherwise (~1.3 s); absent, computed
   * too: the dev server, a year added since the build (ATLAS-399).
   */
  readonly baked?: BakedOverlaps
}

/** A tribe's ground, in its colour. */
export interface SettledTribe {
  /** The tribe's id. */
  territory: string
  /** The `#rrggbb` it would have been filled in. */
  colour: string
  /** Its rings, outer and holes alike, in grid coordinates. */
  rings: UvPoint[][]
  /**
   * How its limit is drawn when it is not a confederation's band: an outlined tribe's rim (CARTO-439) or a tribe's margin
   * (CARTO-447); absent for a confederation.
   */
  style?: MarkedTribeStyle
  /** The display level it is drawn as a tribe from (ATLAS-828); absent for one drawn so at every level. */
  shownFrom?: number
  /** The display level it gives way at, when the peoples folded into it come apart; absent for one that lasts. */
  shownUntil?: number
}

/** An authored year settled: what the atlas's layers read for it. */
export interface SettledYear {
  /** Each region's tint at the deepest level, a tribe's `null`. */
  readonly tints: (RgbColor | null)[]
  /** Each level's tints, level 0 first, one per region. */
  readonly tintLevels: (RgbColor | null)[][]
  /** The deepest level of homage. */
  readonly homageDepth: number
  /** The exact border lines, drawn from the anchors. */
  readonly borders: RegionBorders
  /** The pattern of each border group, keyed by its pair as `"a:b"`. */
  readonly patterns: ReadonlyMap<string, BorderPattern>
  /** The split level of each border group, keyed by its pair as `"a:b"`. */
  readonly levels: ReadonlyMap<string, number>
  /** The author's ink and weight of each border group that carries one, keyed by its pair as `"a:b"` (CARTO-665). */
  readonly inks: ReadonlyMap<string, AtlasInk>
  /** Each tribe's ground, in its colour; empty for a year with no tribe. */
  readonly tribes: SettledTribe[]
  /**
   * Each region's band depth (ATLAS-398, `data/vassalBand`): its territory's depth of homage when it wears the vassals'
   * band, `0` for a sovereign — one per region, in the fills' order. A tribe that owes homage has its depth too: from
   * afar it wears the band of the vassal it is folded into (ATLAS-828).
   */
  readonly bandDepths: number[]
  /** The pieces of ground two territories or more cover, to hatch in their colours (ATLAS-399); empty when none. */
  readonly hatches: OverlapHatch[]
  /** The overlaps the geometry refused, left unhatched — said by the page, which reads them. */
  readonly hatchRefusals: OverlapRefusal[]
  /** Where the overlaps came from: the build's file, or computed here — the page warns when a file was stale. */
  readonly overlapsFrom: 'build' | 'computed'
}

/**
 * Settle an authored year: its homage, its exact lines, its colours, its tints by level, its tribes, its vassals' band
 * depths and its overlaps to hatch — the overlaps the costliest, ~1.3 s a year (ATLAS-399).
 * @param request - the year, its frame, its regions and the palette
 * @param mask - the land mask the coastline borders are cut against, or `null` when it failed
 * @param warn - where a border the atlas cannot draw yet is said — the console of the thread it runs on
 * @returns the year settled, the overlaps the geometry refused among it
 */
export function settleAuthoredYear(
  request: SettleRequest,
  mask: LandMask | null,
  warn: (message: string) => void = (message) => {
    console.warn(message)
  }
): SettledYear {
  const { year, bbox, regions, palette } = request
  const homage = homageLevels(year.registry.territories)
  const exact = exactBordersOf(year, bbox, mask, warn, homage)
  const document = openYearDocument(year)
  const colours = territoryColours(document, palette)
  const uncoloured = uncolouredIds(year.registry.territories)
  const fromBuild = request.baked?.key === overlapsKey(year) ? request.baked.overlaps : null
  const banded = bandedVassalIds(year.registry.territories)
  const overlaps = overlapHatches(
    fromBuild ?? yearOverlaps(document),
    bbox,
    { colours, uncoloured },
    (territory) => bandDepthOf(territory, banded, homage)
  )
  const { deepest, levels } = tintsByLevel(year, regions, { colours, uncoloured }, homage)
  return {
    tints: deepest,
    tintLevels: levels,
    homageDepth: homage.deepest,
    borders: exact.borders,
    patterns: exact.patterns,
    levels: exact.levels,
    inks: exact.inks,
    tribes: colouredTribes(year, regions, { colours, uncoloured }, homage),
    bandDepths: regionBandDepths(regions, withVassalPeoples(year, banded, homage), homage),
    hatches: overlaps.hatches,
    hatchRefusals: overlaps.refused,
    overlapsFrom: fromBuild === null ? 'computed' : 'build',
  }
}

/**
 * Each tribe's ground in its colour, from the regions the fills are cut from — so the tribe fades from the very
 * outline the borders and the fills are drawn on.
 * @param year - the year's three files, whose registry says who is a tribe
 * @param regions - its regions, each carrying the id of its territory
 * @param painted - every coloured territory's colour, by id, and the territories drawn with no fill, whose band is not drawn
 *   either (CARTO-445)
 * @param painted.colours - `territoryColours` of the year
 * @param painted.uncoloured - `uncolouredIds` of the year
 * @param homage - the year's homage read as levels
 * @returns one area per region of a coloured tribe, and one for a tribe with those folded into it from afar; empty for a
 *   year with no tribe
 */
function colouredTribes(
  year: AuthoredYear,
  regions: readonly SettleRegion[],
  painted: { colours: ReadonlyMap<string, string>; uncoloured: ReadonlySet<string> },
  homage: HomageLevels
): SettledTribe[] {
  const { colours } = painted
  const { territories } = year.registry
  const drawn = drawnPeoples(regions, territories)
  const styles = new Map(
    year.registry.territories.map((territory) => [territory.id, tribeStyleOf(territory)])
  )
  // Each coloured people's regions, in the order the fills are laid.
  const grounds = new Map<string, SettleRegion[]>()
  for (const region of regions) {
    const { territoryId } = region
    if (territoryId === undefined || !drawn.has(territoryId)) continue
    grounds.set(territoryId, [...(grounds.get(territoryId) ?? []), region])
  }
  return peopleStages(drawn, unfilledIds(territories), homage).flatMap((stage) => {
    const { territory, members, from, until } = stage
    const colour = colours.get(territory)
    if (colour === undefined) {
      // territoryColours colours every territory of the year, and the reader refused a claim naming none.
      console.error(`[atlas] tribe "${territory}" has no colour; it is not drawn.`)
      return []
    }
    const style = styles.get(territory)
    const area = {
      territory,
      colour,
      ...(style === undefined || style === null || style === 'band' ? {} : { style }),
      ...(from === 0 ? {} : { shownFrom: from }),
      ...(until === null ? {} : { shownUntil: until }),
    }
    const own = members.flatMap((id) => grounds.get(id) ?? [])
    // A people alone is drawn region by region; with those folded into it, as one ground, the limits between them gone.
    return members.length === 1
      ? own.map(({ rings }) => ({ ...area, rings }))
      : [{ ...area, rings: unionRings(own) }]
  })
}

/**
 * The territories whose region carries a band depth: the banded vassals, and the peoples folded into a suzerain from afar.
 * @param year - the year's three files
 * @param banded - the vassals wearing the band
 * @param homage - the year's homage read as levels
 * @returns their ids
 */
function withVassalPeoples(
  year: AuthoredYear,
  banded: ReadonlySet<string>,
  homage: HomageLevels
): Set<string> {
  const unfilled = unfilledIds(year.registry.territories)
  return new Set([
    ...banded,
    ...[...unfilled].filter((id) => peopleShownFrom(id, unfilled, homage) > 0),
  ])
}

/**
 * An authored year's tints at every level of homage, a tribe unfilled from the level it is drawn as one. The levels below the deepest come
 * from the homage (`authoredTintLevels`); the deepest is each region's own colour.
 * @param year - the year's three files
 * @param regions - its regions, each carrying the id of its territory
 * @param painted - every coloured territory's colour, by id, and the territories drawn with no fill (CARTO-445)
 * @param painted.colours - `territoryColours` of the year
 * @param painted.uncoloured - `uncolouredIds` of the year
 * @param homage - the year's homage read as levels
 * @returns the deepest level's tints, and every level's, level 0 first — each one tint per region
 * @throws when the homage gives no level at all — a defect, never a year with no tint
 */
function tintsByLevel(
  year: AuthoredYear,
  regions: readonly SettleRegion[],
  painted: { colours: ReadonlyMap<string, string>; uncoloured: ReadonlySet<string> },
  homage: HomageLevels
): { deepest: (RgbColor | null)[]; levels: (RgbColor | null)[][] } {
  const tribes = unfilledIds(year.registry.territories)
  // A tribe's region gets no tint once it is drawn as one; before, it wears its suzerain's (ATLAS-828).
  const unlessTribe = (tint: RgbColor | null, index: number, level: number): RgbColor | null => {
    const territory = regions[index]?.territoryId
    if (territory === undefined || !tribes.has(territory)) return tint
    return level >= peopleShownFrom(territory, tribes, homage) ? null : tint
  }
  // The last level is each region's own colour (`authoredTintLevels` says so): the deepest.
  const levels = authoredTintLevels(painted.colours, painted.uncoloured, regions, homage).map(
    (tints, level) => tints.map((tint, index) => unlessTribe(tint, index, level))
  )
  const deepest = levels.at(-1)
  // The homage always gives a level 0: none at all is a defect, said — never a year settled with no tint (review
  // ARCH-014).
  if (deepest === undefined)
    throw new Error(`[atlas] the homage of ${String(year.year)} gave no level of tints`)
  return { deepest, levels }
}
