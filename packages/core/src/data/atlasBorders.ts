import {
  horizontalToLongitude,
  latitudeToVertical,
  longitudeToHorizontal,
  verticalToLatitude,
} from '../geo/mercator'

import { handFor } from './borderHands'
import { claimEnclosure, deriveBorders, maskDerivationDeps } from './derivedBorders'
import { homageLevels } from './homageLevels'
import { landPieces } from './landClip'
import { asSeenAcrossTribes, isTribeEdge, peopleShownFrom, tribeIds, unfilledIds } from './tribes'
import { openYearDocument } from './yearDocument'

import type { HandPattern } from './borderHands'
import type { BorderPattern } from './borderStyles'
import type { UvPoint } from './coastlineSource'
import type { BorderInk, DerivedBorder } from './derivedBorders'
import type { HomageLevels } from './homageLevels'
import type { LandMask } from './landMask'
import type { RegionBorders, StagedFrontier } from './regionBorders'
import type { YearDocument } from './yearDocument'
import type { AuthoredYear } from './yearFormat'
import type { GeoBounds } from '../geo/mercator'

/**
 * An authored year's borders as the atlas draws them — exact, from the anchors the Cartographer shares,
 * each in its hand and with its author's overrides (D1 of `files/plans/borders/plan.md`, the dev's call of
 * 2026-10-13: *"l'atlas dessine les frontières exactes depuis les ancres"*).
 *
 * **In the atlas's own shape**, `RegionBorders` in grid coordinates, so its line layers draw them unchanged.
 * Each border is its own group, under a pair of indices of its own: the atlas looks a pattern up by pair,
 * and here the pattern is the border's hand, not a name rule.
 *
 * **No smoothing** — the dev's D3: the line goes through the anchors, so a city sitting in a bend is on the
 * side the author put it.
 *
 * **The author's ink and weight** (CARTO-665) travel beside the pattern, per group (`inks`). **What the atlas does
 * not draw yet, said here and at run time**: a hand's **weight from the table** — the atlas's widths being one per
 * kind of line — a **border between vassals** has its own, a faint continuous line since ATLAS-597
 * (2026-11-29: their bands part them; the Cartographer draws the same line since CARTO-602) — and an authored hand, ink or weight on a **frontier**, which the atlas draws in its
 * one dark stroke whatever the author chose (review ARCH-001 of CARTO-665). The latter is warned once per derivation.
 *
 * **A tribe has no borders of its own** — as in the Cartographer (`tribes.ts`): a border between two tribes,
 * or between a tribe and the sea or ground nobody claims, is left out; one between a tribe and a state is the
 * state's, drawn like any other, its split level read as for any pair. Its limit is drawn by its own colour fading out (`tribeFeather`, ATLAS-258), from the region's
 * rings the atlas already holds; nothing of it comes back from here.
 *
 * **Each group carries its split level** (`homageLevels`, ATLAS-253): the first display level at which its
 * two sides wear different colours, so the atlas can hide a border between a vassal and its suzerain
 * until the zoom shows the vassal apart. The frontier against unclaimed ground has one side only and is
 * level 0, shown at every zoom; so is a border with a tribe on one side, when the tribe owes nobody.
 *
 * **A tribe that owes homage changes with the zoom** (ATLAS-828): from afar it is a vassal like any other, folded into its
 * suzerain, and its limits are a vassal's; from the level it is drawn as a tribe (`peopleShownFrom`) they are a tribe's,
 * as above. Each look is a group of its own, drawn from one level until another ({@link stagesOf}).
 */

/**
 * A group's ink as the atlas lays it: the author's ink, weight and opacity, and — for a dressing laid close up only —
 * the pattern drawn close up, the group's own pattern being then the rule's, kept from afar (the dev, 2026-12-08).
 */
export interface AtlasInk extends BorderInk {
  /** The pattern drawn close up when the dressing is laid close up only; `null` otherwise. */
  closePattern: BorderPattern | null
}

/** An authored year's borders, and the pattern each group is drawn in. */
export interface ExactBorders {
  /** The lines, in grid coordinates — the frontier against unclaimed ground apart, as the atlas draws it. */
  borders: RegionBorders
  /** The pattern of each group, keyed by its pair as `"a:b"`. */
  patterns: ReadonlyMap<string, BorderPattern>
  /** The split level of each group, keyed by its pair as `"a:b"` — `0` shows it at every zoom. */
  levels: ReadonlyMap<string, number>
  /**
   * The author's ink and weight of each group that carries one, keyed by its pair as `"a:b"` (CARTO-665) — a group
   * absent is drawn in the rule's ink and width.
   */
  inks: ReadonlyMap<string, AtlasInk>
}

/**
 * The atlas's pattern for a hand. The atlas draws three; a dotted hand reads as dashed there until it has
 * a dot of its own — the one approximation of this file, said here rather than hidden.
 */
const ATLAS_PATTERN: Readonly<Record<Exclude<HandPattern, 'none'>, BorderPattern>> = {
  solid: 'solid',
  dotted: 'dashed',
  dashed: 'dashed',
  double: 'double',
}

/**
 * How far beside a frontier its two sides are asked, in degrees — about two land-mask cells, as the derivation asks a
 * run's far side (`derivedBorders`).
 */
const SIDE_OFFSET_DEG = 0.05

/**
 * Whether the territory a frontier bounds lies on the left of its run, north up — tried at the run's middle segment. A
 * sliver narrower than the offset, where neither or both sides are its, is left as it runs.
 * @param run - the frontier's anchors, in order
 * @param owner - the territory it bounds
 * @param doc - the document, for the anchors
 * @param holds - whether a territory's claim encloses a point
 * @returns `false` only when the territory is clearly on the right
 */
function heldOnTheLeft(
  run: readonly number[],
  owner: string,
  doc: YearDocument,
  holds: (territory: string, point: readonly [number, number]) => boolean
): boolean {
  const middle = Math.max(0, Math.floor((run.length - 2) / 2))
  // Every index resolves (`assembleAuthoredYear` refused the year otherwise), and a run has two anchors at least.
  const a = doc.anchors[run[middle] ?? -1]
  const b = doc.anchors[run[middle + 1] ?? -1]
  if (a === undefined || b === undefined) return true
  const dx = b[0] - a[0]
  const dy = b[1] - a[1]
  const length = Math.hypot(dx, dy)
  if (length === 0) return true
  const [nx, ny] = [(-dy / length) * SIDE_OFFSET_DEG, (dx / length) * SIDE_OFFSET_DEG]
  const mid: [number, number] = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]
  const left = holds(owner, [mid[0] + nx, mid[1] + ny])
  const right = holds(owner, [mid[0] - nx, mid[1] - ny])
  return !(right && !left)
}

/**
 * A frontier's run with its territory on the left, north up — reversed when the territory is on the right.
 * @param run - the frontier's anchors, in order
 * @param owner - the territory it bounds, as the border names it
 * @param doc - the document, for the anchors
 * @param holds - whether a territory's claim encloses a point
 * @returns the run, oriented
 */
function leftHanded(
  run: number[],
  owner: string | undefined,
  doc: YearDocument,
  holds: (territory: string, point: readonly [number, number]) => boolean
): number[] {
  // A frontier always names its one territory; without it, the run stays as it was derived.
  if (owner === undefined || heldOnTheLeft(run, owner, doc, holds)) return run
  return [...run].reverse()
}

/**
 * A point carried from one frame to another, through its longitude and latitude.
 * @param p - the point, in the first frame's uv
 * @param from - the frame it is in
 * @param to - the frame it goes to
 * @returns the point in the second frame's uv
 */
function across(p: UvPoint, from: GeoBounds, to: GeoBounds): UvPoint {
  return {
    u: longitudeToHorizontal(horizontalToLongitude(p.u, from), to),
    v: latitudeToVertical(verticalToLatitude(p.v, from), to),
  }
}

/**
 * A line kept over land only (CORE-421): an outline may run over the sea, the fill stops on the coast, and so does
 * the stroke. Cut in the mask's own frame, handed back in the map's — the two agree in the atlas; nothing here
 * assumes it.
 * @param points - the line, in the map's uv
 * @param bbox - the map's frame
 * @param mask - the land mask, or `null` when it failed — the line is then kept whole
 * @returns its pieces over land, in the map's uv — none for a line of fewer than two points
 */
function landOnly(points: UvPoint[], bbox: GeoBounds, mask: LandMask | null): UvPoint[][] {
  if (mask === null) return points.length >= 2 ? [points] : []
  const frame = mask.meta.bbox
  return landPieces(
    points.map((p) => across(p, bbox, frame)),
    mask
  ).map((piece) => piece.map((p) => across(p, frame, bbox)))
}

/**
 * A run of anchors on the map's grid.
 * @param run - the anchors, in order; every one resolves, `assembleAuthoredYear` having refused the year otherwise
 * @param doc - the document, for the anchors
 * @param bbox - the map's frame
 * @returns its points, in the map's uv
 */
function runOnGrid(run: readonly number[], doc: YearDocument, bbox: GeoBounds): UvPoint[] {
  return run
    .map((index) => doc.anchors[index])
    .filter((anchor): anchor is [number, number] => anchor !== undefined)
    .map(([lon, lat]) => ({
      u: longitudeToHorizontal(lon, bbox),
      v: latitudeToVertical(lat, bbox),
    }))
}

/**
 * The year's tribes, each with the display level it is drawn as one from (`peopleShownFrom`).
 * @param doc - the document
 * @param homage - the year's homage read as levels
 * @returns the levels, by id
 */
function tribesShownFrom(doc: YearDocument, homage: HomageLevels): Map<string, number> {
  const unfilled = unfilledIds(doc.territories)
  return new Map(
    [...tribeIds(doc.territories)].map((id) => [id, peopleShownFrom(id, unfilled, homage)])
  )
}

/** A run of display levels over which a border keeps one look. */
interface BorderStage {
  /** The level it starts at. */
  readonly from: number
  /** The level it ends at; `null` when it lasts. */
  readonly until: number | null
  /** The border's sides drawn as tribes there. */
  readonly tribes: ReadonlySet<string>
}

/**
 * The looks a border takes as the zoom shows the year's homage: one for a border whose sides never change, another from
 * each level a vassal tribe beside it is drawn as a tribe (ATLAS-828).
 * @param between - the territories the border separates
 * @param tribes - each tribe's level it is drawn as one from, by id
 * @returns the looks, the farthest first
 */
function stagesOf(
  between: readonly string[],
  tribes: ReadonlyMap<string, number>
): readonly BorderStage[] {
  const shown = between.map((id) => tribes.get(id)).filter((level) => level !== undefined)
  const starts = [...new Set([0, ...shown])].sort((a, b) => a - b)
  return starts.map((from, index) => ({
    from,
    until: starts[index + 1] ?? null,
    tribes: new Set(between.filter((id) => (tribes.get(id) ?? Infinity) <= from)),
  }))
}

/**
 * File a frontier's runs under the levels they are drawn at.
 * @param borders - the year's lines, written in place
 * @param stage - the levels
 * @param lines - the runs
 */
function fileFrontier(
  borders: RegionBorders,
  stage: Pick<StagedFrontier, 'from' | 'until'>,
  lines: UvPoint[][]
): void {
  if (stage.from === 0 && stage.until === null) {
    borders.frontier.push(...lines)
    return
  }
  if (lines.length === 0) return
  borders.stagedFrontier ??= []
  borders.stagedFrontier.push({ from: stage.from, until: stage.until, lines })
}

/**
 * Derive an authored year's borders for the atlas.
 *
 * **Without a land mask, no frontier against unclaimed ground** — every far side nobody claims is read as
 * sea. The same answer the raster derivation gives when the mask failed, so the atlas's declared degraded
 * mode (its notice already posted) covers both kinds of year alike.
 * @param authored - the year's three files
 * @param bbox - the frame the anchors are projected against — the manifest's, which is the DEM's
 * @param mask - which cells are dry, or `null` when the asset failed
 * @param warn - where a hand the atlas cannot draw is said; the console in the application
 * @param homage - the year's homage read as levels — passed in by a caller that reads it for the fills too,
 *   so a loop of homage is said once per year rather than once per use
 * @returns the lines, their patterns and their split levels
 */
export function exactBordersOf(
  authored: AuthoredYear,
  bbox: GeoBounds,
  mask: LandMask | null,
  warn: (message: string) => void = (message) => {
    console.warn(message)
  },
  homage: HomageLevels = homageLevels(authored.registry.territories)
): ExactBorders {
  const doc = openYearDocument(authored)
  const derived = deriveBorders(doc, mask === null ? {} : maskDerivationDeps(doc, mask))
  const tribes = tribesShownFrom(doc, homage)
  const borders: RegionBorders = { between: [], frontier: [] }
  const patterns = new Map<string, BorderPattern>()
  const levels = new Map<string, number>()
  const inks = new Map<string, AtlasInk>()
  const toGrid = (run: readonly number[]): UvPoint[] => runOnGrid(run, doc, bbox)
  const holds = claimEnclosure(doc)
  // A border stops on the coast as the fill does (CORE-421). Without a mask, kept whole — the degraded mode above.
  const overLand = (points: UvPoint[]): UvPoint[][] => landOnly(points, bbox, mask)
  const undrawn = new Set<DerivedBorder>()
  // One look of a border, over the levels it lasts.
  const draw = (border: DerivedBorder, stage: BorderStage): void => {
    if (isTribeEdge(border, stage.tribes)) return
    // Across a tribe a state shows its frontier, never a border between two states.
    const seen = asSeenAcrossTribes(border, stage.tribes)
    const hand = handFor(seen, warn)
    if (hand.pattern === 'none') return
    if (!hand.cased) {
      // An authored pattern, ink or weight on a frontier is drawn in the one frontier stroke — said, never silent.
      if (isDressed(seen)) undrawn.add(border)
      // The territory a frontier bounds: its one side, or across a tribe the side that is not one.
      const owner = seen.between.find((id) => !stage.tribes.has(id))
      fileFrontier(borders, stage, overLand(toGrid(leftHanded(border.run, owner, doc, holds))))
      return
    }
    // A vassal's limit inside its realm is not told from afar: nothing to draw when the look ends before it is.
    const level = splitLevelOf(border, homage)
    if (stage.until !== null && level >= stage.until) return
    // A line of fewer than two points, or wholly at sea, draws nothing.
    const lines = overLand(toGrid(border.run))
    if (lines.length === 0) return
    const key = borders.between.length
    const { until } = stage
    borders.between.push({ pair: [key, key], lines, ...(until === null ? {} : { until }) })
    const { pattern, ink } = patternAndInk(seen, hand.pattern, warn)
    patterns.set(pairKey([key, key]), pattern)
    levels.set(pairKey([key, key]), level)
    fileInk(inks, pairKey([key, key]), ink)
  }
  for (const border of derived)
    for (const stage of stagesOf(border.between, tribes)) draw(border, stage)
  warnUndrawnHands(undrawn.size, warn)
  return { borders, patterns, levels, inks }
}

/**
 * A drawn group's pattern and ink. **Laid close up only** (the dev, 2026-12-08): the group keeps its relation's pattern,
 * drawn from afar, and the author's goes with the ink, drawn close up.
 * @param seen - the border, as seen across tribes
 * @param authored - the pattern its hand draws, the author's when he set one
 * @param warn - where an unknown hand is said
 * @returns the group's pattern and its ink
 */
function patternAndInk(
  seen: Parameters<typeof handFor>[0] & { ink: BorderInk },
  authored: Exclude<HandPattern, 'none'>,
  warn: (message: string) => void
): { pattern: BorderPattern; ink: AtlasInk } {
  if (seen.ink.closeUpOnly !== true)
    return { pattern: ATLAS_PATTERN[authored], ink: { ...seen.ink, closePattern: null } }
  const rule = handFor({ ...seen, hand: null }, warn).pattern
  return {
    pattern: ATLAS_PATTERN[rule === 'none' ? authored : rule],
    ink: { ...seen.ink, closePattern: ATLAS_PATTERN[authored] },
  }
}

/**
 * File a group's ink, weight, opacity or close-up pattern when its author set one (CARTO-665); a group drawn by the
 * rule is left out of the map.
 * @param inks - the inks filed so far
 * @param key - the group's key, `"a:b"`
 * @param ink - the border's ink
 */
function fileInk(inks: Map<string, AtlasInk>, key: string, ink: AtlasInk): void {
  if (
    ink.color !== null ||
    ink.weight !== null ||
    ink.opacity !== null ||
    ink.closePattern !== null
  )
    inks.set(key, ink)
}

/**
 * Whether the author dressed a border at all — a pattern, an ink, a weight, an opacity or a reach (CARTO-665,
 * 2026-12-08).
 * @param border - the border, as seen across tribes
 * @param border.hand - its authored pattern, `null` for the rule's
 * @param border.ink - its authored ink, weight, opacity and reach
 * @returns `true` when one of them is set
 */
function isDressed(border: { hand: string | null; ink: BorderInk }): boolean {
  const { color, weight, opacity, closeUpOnly } = border.ink
  return (
    border.hand !== null ||
    color !== null ||
    weight !== null ||
    opacity !== null ||
    closeUpOnly === true
  )
}

/**
 * Say, once per derivation, how many frontier stretches carry a hand the atlas cannot draw there.
 * @param count - how many
 * @param warn - where it is said
 * @returns nothing; silent for none
 */
function warnUndrawnHands(count: number, warn: (message: string) => void): void {
  if (count > 0)
    warn(
      `[atlas] ${String(count)} frontier stretch(es) carry an authored pattern, ink or weight the atlas draws as its frontier stroke.`
    )
}

/**
 * The split level of a derived border: the first display level at which its two sides wear different
 * colours.
 *
 * A border touching a tribe drawn as one never reaches here: across it a state shows its frontier
 * (`asSeenAcrossTribes`), filed by its own levels ({@link stagesOf}).
 * @param border - the border, naming who it separates
 * @param homage - the year's homage
 * @returns `0` for a border with one side — the sea or ground nobody claims beyond it — else the pair's
 *   split level
 */
function splitLevelOf(border: Pick<DerivedBorder, 'between'>, homage: HomageLevels): number {
  const [one, other] = border.between
  if (one === undefined || other === undefined) return 0
  return homage.splitLevel(one, other)
}

/**
 * The key a group's pattern is filed under.
 * @param pair - the group's two indices
 * @returns `"a:b"`
 */
export function pairKey(pair: readonly [number, number]): string {
  return `${String(pair[0])}:${String(pair[1])}`
}
