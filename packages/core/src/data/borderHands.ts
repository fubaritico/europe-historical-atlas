import type { BorderRelation } from './borderRelation'
import type { DerivedBorder } from './derivedBorders'

/**
 * How each kind of border is drawn — the hands of `s08` (*the five hands*), as one table.
 *
 * **Geometry of the stroke only, never its colours**: the pattern, whether it is cased, and its weight. Each
 * application inks it in its own palette (the atlas's cream core in a brown casing, the Cartographer's
 * the same), so a change here redraws both alike — the dev's rule for the rivers, applied to the borders.
 *
 * **Claude's proposal for D2, not yet the dev's decision** (`files/plans/borders/plan.md`): one constant
 * read by both apps, a panel to edit it later.
 */

/** A stroke's pattern. `none` draws nothing — a coast is already drawn by the coastline itself. */
export type HandPattern = 'solid' | 'dotted' | 'dashed' | 'double' | 'none'

/** How one kind of border is drawn. */
export interface BorderHand {
  /** The pattern. */
  pattern: HandPattern
  /** Whether it is a light core inside a dark casing — the atlas's border — or one dark stroke. */
  cased: boolean
  /**
   * A multiplier of the application's base width, a border between sovereigns being `1`: the author's when he set one,
   * else the relation's. **The author's is a thickness, not a factor of the rule's** (the dev, 2026-12-09: *"it is not
   * a factor, it is a thickness"*) — the same stroke on a border between vassals as between sovereigns.
   */
  weight: number
  /**
   * The author's ink, `#rrggbb`, or `null` for the application's palette (CARTO-665). It inks the core of a cased
   * stroke — its casing then takes the other end of the lightness scale (`casingFor`) — or the whole of a single one.
   */
  color: string | null
  /**
   * The author's own weight, `null` when unset — {@link BorderHand.weight} then, kept apart for an application whose
   * widths no longer follow the table's (the Cartographer since CARTO-602) and must know the rule's from a chosen one.
   */
  scale: number | null
  /**
   * The author's opacity, from `0` to `1`, or `null` for the application's own — the rule's in the atlas, opaque in the
   * Cartographer (the dev, 2026-12-08).
   */
  opacity: number | null
}

/**
 * The weight of a border between a vassal and its suzerain, or between two vassals of one lord — **half again a
 * sovereign's** (ATLAS-398, the dev, 2026-11-09: *"a bit thicker"*, so that beside the vassals' band the white dotted
 * border reads). Read by both applications: the Cartographer multiplies its stroke and its dots by it, the atlas its
 * vassal border's width, dot and gap (`scene/political/borders/mapBorderLayer`). It was `1` before.
 */
export const VASSAL_HAND_WEIGHT = 1.5

/**
 * The hand of each relation (`s08`):
 * - between two sovereigns, solid and cased;
 * - between a vassal and its suzerain, dotted — the relation crosses the hierarchy;
 * - between two vassals of one lord, **the same stroke as a vassal against its lord** — the dev's call,
 *   2026-10-15: a vassal is dotted against its lord and against its peers under that lord, at the same
 *   weight; only a limit against another lineage is solid. It was solid and lighter from 2026-09-27 (`s08`). Both
 *   at {@link VASSAL_HAND_WEIGHT} since 2026-11-09;
 * - against ground nobody claims, the frontier: one dark stroke, as the atlas draws it today;
 * - a coastline, nothing.
 */
export const RELATION_HANDS: Readonly<Record<BorderRelation, BorderHand>> = {
  sovereign: { pattern: 'solid', cased: true, weight: 1, color: null, scale: null, opacity: null },
  vassal: {
    pattern: 'dotted',
    cased: true,
    weight: VASSAL_HAND_WEIGHT,
    color: null,
    scale: null,
    opacity: null,
  },
  'co-vassal': {
    pattern: 'dotted',
    cased: true,
    weight: VASSAL_HAND_WEIGHT,
    color: null,
    scale: null,
    opacity: null,
  },
  unclaimed: { pattern: 'solid', cased: false, weight: 1, color: null, scale: null, opacity: null },
  coastline: { pattern: 'none', cased: false, weight: 1, color: null, scale: null, opacity: null },
}

/**
 * The casing a light or dark ink needs to read over any fill (`s13`: *"the casing keeps its own contrast rule"*): the
 * other end of the lightness scale — a dark brown under a light ink, a cream under a dark one. No single ink clears
 * 3:1 against the palette, a casing at the opposite end always does against one of its two strokes (A11Y-101).
 * @param ink - the core's ink, `#rrggbb`
 * @returns the casing's ink
 */
export function casingFor(ink: string): string {
  const channel = (at: number): number => {
    const c = Number.parseInt(ink.slice(at, at + 2), 16) / 255
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  }
  const luminance = 0.2126 * channel(1) + 0.7152 * channel(3) + 0.0722 * channel(5)
  return luminance > 0.18 ? '#5c3a2e' : '#f3e7cd'
}

/** The patterns an authored hand may name. */
const PATTERNS: readonly HandPattern[] = ['solid', 'dotted', 'dashed', 'double', 'none']

/**
 * Whether an authored hand names a pattern this table knows.
 * @param hand - the hand as the file holds it
 * @returns `true` for one of {@link HandPattern}
 */
function isHandPattern(hand: string): hand is HandPattern {
  return PATTERNS.some((pattern) => pattern === hand)
}

/**
 * The weight each step is drawn at, a border between sovereigns — 4 wide — being `1` (the dev, 2026-12-09, on sight:
 * *"mets fin à 3 … épais à 5, très épais à 6 — on n'aura jamais besoin d'épaisseurs pareilles"*): thin 3, the rule's
 * 4, heavy 5, very heavy 6, where the file's own steps gave 2, 4, 6 and 8. The file keeps its steps (`BORDER_WEIGHTS`),
 * so the list still words them.
 */
export const STROKE_WEIGHTS: ReadonlyMap<number, number> = new Map([
  [0.5, 0.75],
  [1, 1],
  [1.5, 1.25],
  [2, 1.5],
])

/**
 * The weight a stroke is drawn at for the weight its author chose: its step's in {@link STROKE_WEIGHTS}, or the number
 * itself for a weight no button offers, written by hand in the file.
 * @param weight - the author's weight, as the file holds it
 * @returns the multiplier of a border between sovereigns to draw it at
 */
export function strokeWeight(weight: number): number {
  return STROKE_WEIGHTS.get(weight) ?? weight
}

/** A border its author dressed with nothing: the rule's colour, weight and opacity. */
const NO_INK: Pick<DerivedBorder['ink'], 'color' | 'weight' | 'opacity'> = {
  color: null,
  weight: null,
  opacity: null,
}

/**
 * The hand a border is drawn in: the one its author set, else its relation's.
 *
 * An authored hand that names no known pattern is drawn by the relation's rule and **said** — the file
 * holds it, so nothing is lost, but a stroke the renderer cannot draw must not pass for one it drew.
 * @param border - the border, its relation and any authored hand
 * @param warn - where an unknown hand is said; the console in the applications
 * @returns how to draw it
 */
export function handFor(
  border: Pick<DerivedBorder, 'relation' | 'hand'> & Partial<Pick<DerivedBorder, 'ink'>>,
  warn: (message: string) => void = (message) => {
    console.warn(message)
  }
): BorderHand {
  const relation = RELATION_HANDS[border.relation]
  // The author's ink and weight dress the stroke whatever its pattern (CARTO-665).
  const ink = border.ink ?? NO_INK
  const scale = ink.weight === null ? null : strokeWeight(ink.weight)
  const rule: BorderHand = {
    ...relation,
    weight: scale ?? relation.weight,
    color: ink.color,
    scale,
    opacity: ink.opacity,
  }
  if (border.hand === null) return rule
  if (isHandPattern(border.hand)) return { ...rule, pattern: border.hand }
  warn(`[borders] the hand "${border.hand}" names no pattern; drawn as its relation's.`)
  return rule
}
