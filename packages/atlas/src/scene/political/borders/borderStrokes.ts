/**
 * How a year's borders are dressed: which passes each pattern is drawn with, in what order, and how the light inlay
 * shows with the zoom. Pure — the strokes are data, drawn by `composedLineLayer`.
 */

import { casingFor, strokeWeight } from '@europe-historical-atlas/core/data/borderHands'

import { offsetPolyline, polylinesToSegments } from '../../lines/polylines'

import { isCloseUpRole } from './composedLineLayer'

import type { ComposedStroke } from './composedLineLayer'
import type { UvSegment } from '../../lines/lineLayer'
import type { AtlasInk } from '@europe-historical-atlas/core/data/atlasBorders'
import type { BorderPattern } from '@europe-historical-atlas/core/data/borderStyles'
import type { RegionBorders } from '@europe-historical-atlas/core/data/regionBorders'

/**
 * How the political line work is dressed. Declared structurally rather than as the dev-panel's parameter
 * type, so this module stays inside the `scene` layer and can be exercised with a literal.
 */
export interface BorderStrokeStyle {
  /** Colour of the narrow core stroke. */
  coreColor: string
  /** Width of the core stroke, in CSS pixels. */
  coreWidth: number
  /** Colour of the wider stroke drawn beneath the core, which shows as an edging either side of it. */
  edgeColor: string
  /** Width of that under-stroke. A core no narrower than it would cover it, so the core's pass is then skipped. */
  edgeWidth: number
  /** Opacity shared by the core and its edging. */
  opacity: number
  /** Whether to draw the frontier against land nobody claims. */
  showFrontier: boolean
  /** Colour of the frontier stroke. */
  frontierColor: string
  /** Width of the frontier stroke, in CSS pixels. */
  frontierWidth: number
  /** Opacity of the frontier stroke — usually below the borders', being a limit rather than a treaty. */
  frontierOpacity: number
  /** The parchment the line work is drawn in from afar. */
  parchmentColor: string
  /** Width of a border between sovereigns from afar, in parchment. */
  farWidth: number
  /** Width of the frontier from afar, in parchment. */
  frontierFarWidth: number
  /** How far beside the frontier its parchment line runs close up, on the unclaimed side, in grid units. */
  frontierSideGap: number
  /** Width of that parchment line. */
  frontierSideWidth: number
  /** Share of its opacity the fading line beyond it takes. */
  frontierFadeShare: number
  /** Colour of a border between vassals. */
  vassalColor: string
  /** Width of a border between vassals. */
  vassalWidth: number
  /** Opacity of a border between vassals. */
  vassalOpacity: number
  /** Dash length in screen pixels, for borders the style table marks as broken (`setDashScale`). */
  dashSize: number
  /** Gap length in screen pixels, for those same borders. */
  gapSize: number
  /** Half the distance between the two runs of a doubled border, in normalized grid units. */
  doubleGap: number
  /**
   * The ink of a patterned border's one stroke when its author chose one (CARTO-665); absent, the edge's — a patterned
   * border has no core for the ink to go in.
   */
  patternColor?: string
}

/**
 * Gather every stretch by the pattern it is drawn with, rather than by the pair it separates.
 *
 * A century can hold hundreds of pairs, and one draw call per pair would trade a rendering problem for a
 * worse one. Three patterns means at most six passes per ink — the rule's, then one set per ink the author chose (CARTO-665).
 * @param groups - the stretches, grouped by the pair of territories they separate
 * @param patternFor - the pattern a pair is drawn with
 * @param doubleGap - how far either half of a doubled border sits from the true line
 * @returns the segments, by pattern
 */
export function groupSegmentsByPattern(
  groups: RegionBorders['between'],
  patternFor: (pair: readonly [number, number]) => BorderPattern,
  doubleGap: number
): Map<BorderPattern, UvSegment[]> {
  const byPattern = new Map<BorderPattern, UvSegment[]>()
  for (const group of groups) {
    const pattern = patternFor(group.pair)
    // A doubled border is the one pattern that needs new geometry: the same run shifted either way.
    const lines =
      pattern === 'double'
        ? group.lines.flatMap((line) => [
            offsetPolyline(line, doubleGap),
            offsetPolyline(line, -doubleGap),
          ])
        : group.lines
    // Cut the lines into segments and add them to their pattern's bucket.
    const bucket = byPattern.get(pattern) ?? []
    for (const segment of polylinesToSegments(lines)) bucket.push(segment)
    byPattern.set(pattern, bucket)
  }
  return byPattern
}

/**
 * A border between vassals: one thin continuous stroke, whatever its pattern — thinner than a border between
 * countries and barely there (ATLAS-597, the dev, 2026-11-29: dots before; a white line, a black one, none at all,
 * then back the same evening as a black line at a twentieth of its opacity; since 2026-12-01 a twentieth from afar, a
 * tenth close up — the bands part the vassals, the line only closes their edge).
 * @param segments - its stretches
 * @param style - how to dress them
 * @returns the pass
 */
function vassalStroke(segments: UvSegment[], style: BorderStrokeStyle): ComposedStroke {
  return {
    segments,
    color: style.vassalColor,
    width: style.vassalWidth,
    opacity: style.vassalOpacity,
    role: 'vassal',
  }
}

/**
 * The passes one pattern is drawn with.
 *
 * A border between vassals is one faint continuous stroke at every zoom (ATLAS-597). Between sovereigns, a patterned
 * border stays a single dark
 * stroke, because its meaning is in its shape and a light inlay would break that shape up; a plain one is a thin
 * parchment line from afar (*« couleur parchemin, un peu plus fin »*), and close up the dark edge with the light
 * inlay on top — the caller crosses from one to the other with the zoom (`setCloseness`).
 * @param pattern - how this group is drawn
 * @param segments - its stretches
 * @param style - how to dress them
 * @param vassal - whether the group lies between vassals — shown only once the zoom shows them
 * @returns the passes, in draw order
 */
export function patternStrokes(
  pattern: BorderPattern,
  segments: UvSegment[],
  style: BorderStrokeStyle,
  vassal = false
): ComposedStroke[] {
  if (vassal) return [vassalStroke(segments, style)]
  // A patterned border: one dark stroke, dashed when the pattern says so.
  if (pattern !== 'solid') {
    return [
      {
        segments,
        color: style.patternColor ?? style.edgeColor,
        // Built at the edge's weight so it matches a plain border at continent scale; the caller thins it
        // as the camera comes in, where a broken line reads heavier than a continuous one of the same
        // width because every dash carries its own two ends.
        width: style.edgeWidth,
        opacity: style.opacity,
        dashed: pattern === 'dashed',
        role: 'pattern',
      },
    ]
  }
  // A plain border: the parchment line seen from afar, then the dark edge, the light inlay laid inside it.
  const strokes: ComposedStroke[] = [
    {
      segments,
      color: style.parchmentColor,
      width: style.farWidth,
      opacity: style.opacity,
      role: 'far',
    },
    {
      segments,
      color: style.edgeColor,
      width: style.edgeWidth,
      opacity: style.opacity,
      role: 'edge',
    },
  ]
  // An inlay no narrower than the edge would cover it entirely — skip the pass rather than pay for one
  // that hides the very thing it sits inside.
  if (style.coreWidth < style.edgeWidth) {
    strokes.push({
      segments,
      color: style.coreColor,
      width: style.coreWidth,
      opacity: style.opacity,
      role: 'inlay',
    })
  }
  return strokes
}

/**
 * Choose the passes that dress a set of derived borders.
 *
 * Pure, and separated from the drawing precisely so it can be exercised without a renderer: the ordering
 * *is* the technique. The widest stroke goes down first and each later one lands on top, so the wide
 * under-stroke survives only as an edging either side of the narrow core — which is how a composed
 * border is obtained without any parallel-offset geometry at all.
 * @param borders - the derived stretches, by kind
 * @param style - how to dress them
 * @param patternFor - the pattern a pair of territories is drawn with
 * @param vassal - whether the borders lie between vassals — a split level past the sovereigns'
 * @param inkFor - the author's ink and weight of a pair (CARTO-665), `null` for the rule's
 * @returns the passes, in draw order
 */
export function buildBorderStrokes(
  borders: RegionBorders,
  style: BorderStrokeStyle,
  patternFor: (pair: readonly [number, number]) => BorderPattern = () => 'solid',
  vassal = false,
  inkFor: (pair: readonly [number, number]) => AtlasInk | null = () => null
): ComposedStroke[] {
  const strokes: ComposedStroke[] = []
  // The frontier goes down first so a negotiated border always wins where the two meet.
  if (style.showFrontier && borders.frontier.length > 0)
    strokes.push(...frontierStrokes(borders.frontier, style))
  // Then the borders between territories, pattern by pattern, each with its own passes — the author's inked ones apart,
  // one set of passes per ink: few, a style chosen by hand (CARTO-665).
  for (const { ink, groups } of groupsByInk(borders.between, inkFor))
    strokes.push(...bucketStrokes(groups, ink, style, patternFor, vassal))
  return strokes
}

/**
 * The passes of one bucket of groups — one ink — in its pattern: the rule's, the author's, or the rule's from afar and
 * the author's close up when the dressing is laid close up only (2026-12-08).
 * @param groups - the bucket's groups
 * @param ink - their ink, `null` for the rule's
 * @param style - the rule's style
 * @param patternFor - the pattern a pair is drawn with
 * @param vassal - whether the borders lie between vassals
 * @returns the passes
 */
function bucketStrokes(
  groups: RegionBorders['between'],
  ink: AtlasInk | null,
  style: BorderStrokeStyle,
  patternFor: (pair: readonly [number, number]) => BorderPattern,
  vassal: boolean
): ComposedStroke[] {
  const dressed = ink === null ? style : withInk(style, ink)
  const passes = (by: typeof patternFor, dress: BorderStrokeStyle): ComposedStroke[] =>
    [...groupSegmentsByPattern(groups, by, dress.doubleGap)].flatMap(([pattern, segments]) =>
      segments.length > 0 ? patternStrokes(pattern, segments, dress, vassal) : []
    )
  const closePattern = ink?.closePattern ?? null
  if (closePattern === null) return passes(patternFor, dressed)
  return closeUpOnly(
    passes(patternFor, style),
    passes(() => closePattern, dressed)
  )
}

/**
 * A dressing laid close up only (the dev, 2026-12-08): the rule's passes seen from afar — the line from afar, a pattern
 * or a vassals' line faded out as the camera nears —, then the author's passes seen close up — the edge and the inlay,
 * a pattern or a vassals' line faded in. The step between the two is the one the borders already take, from the first
 * level of detail to the second.
 * @param rule - the group's passes in the rule's style and pattern
 * @param authored - its passes in the author's
 * @returns the passes, the rule's afar then the author's close up
 */
function closeUpOnly(rule: ComposedStroke[], authored: ComposedStroke[]): ComposedStroke[] {
  const afar = rule
    .filter((stroke) => !isCloseUpRole(stroke.role))
    .map((stroke): ComposedStroke => (stroke.role === 'far' ? stroke : { ...stroke, phase: 'far' }))
  const close = authored
    .filter((stroke) => stroke.role !== 'far')
    .map((stroke): ComposedStroke =>
      isCloseUpRole(stroke.role) ? stroke : { ...stroke, phase: 'close' }
    )
  return [...afar, ...close]
}

/**
 * The border groups by their author's ink — the rule's first, then one bucket per ink (CARTO-665).
 * @param groups - the stretches, grouped by pair
 * @param inkFor - the author's ink of a pair, `null` for the rule's
 * @returns the buckets, the rule's first
 */
function groupsByInk(
  groups: RegionBorders['between'],
  inkFor: (pair: readonly [number, number]) => AtlasInk | null
): { ink: AtlasInk | null; groups: RegionBorders['between'] }[] {
  const buckets = new Map<string, { ink: AtlasInk | null; groups: RegionBorders['between'] }>([
    ['rule', { ink: null, groups: [] }],
  ])
  for (const group of groups) {
    const ink = inkFor(group.pair)
    const key = ink === null ? 'rule' : JSON.stringify(ink)
    const bucket = buckets.get(key) ?? { ink, groups: [] }
    bucket.groups.push(group)
    buckets.set(key, bucket)
  }
  return [...buckets.values()]
}

/**
 * A border's style with its author's ink and weight laid on it (CARTO-665; `s13`, *give a line its own ink*): the ink
 * replaces the core, the casing takes the other end of the lightness scale so the line still reads over any fill, a
 * single stroke — a patterned border, a border between vassals, the line from afar — takes the ink whole. **The weight
 * is a thickness, not a factor of the rule's** (the dev, 2026-12-09: *"it is not a factor, it is a thickness"*): a
 * border between sovereigns being `1`, the same weight draws the same stroke on a border between vassals — whose own
 * line, a quarter as wide, a factor left unreadable. Unset, every width is the rule's. **At the rule's opacity** (the dev, 2026-12-07: *"la même opacité sur les frontières
 * custom que sur les frontières classiques"*): 25 % between states, 5 to 10 % between vassals — the ink changes the
 * colour and the width, never how transparent the line is. **Unless the author set an opacity** (the dev, 2026-12-08:
 * *"qu'on puisse définir l'opacité dans le style de la frontière plutôt que par rapport à une constante"*): then it
 * is the group's, for every stroke. The Cartographer keeps it opaque, to show what was laid.
 * @param style - the rule's style
 * @param ink - the author's ink and weight; a `null` field keeps the rule's
 * @returns the style to draw that group with
 */
export function withInk(style: BorderStrokeStyle, ink: AtlasInk): BorderStrokeStyle {
  const weight = ink.weight === null ? 1 : strokeWeight(ink.weight)
  const widths = {
    coreWidth: style.coreWidth * weight,
    edgeWidth: style.edgeWidth * weight,
    farWidth: style.farWidth * weight,
    vassalWidth: ink.weight === null ? style.vassalWidth : style.edgeWidth * weight,
  }
  // The author's opacity, when he set one, in place of the rule's for every stroke of the group (the dev, 2026-12-08).
  const opacities =
    ink.opacity === null
      ? {}
      : { opacity: ink.opacity, vassalOpacity: ink.opacity, frontierOpacity: ink.opacity }
  if (ink.color === null) return { ...style, ...widths, ...opacities }
  return {
    ...style,
    ...widths,
    ...opacities,
    coreColor: ink.color,
    edgeColor: casingFor(ink.color),
    patternColor: ink.color,
    parchmentColor: ink.color,
    vassalColor: ink.color,
  }
}

/**
 * The passes of the frontier against land nobody claims (the dev, 2026-10-29): a thin parchment line from afar; close
 * up, the dark stroke on the limit, a parchment one beside it on the unclaimed side, and beyond it the same line half
 * gone, so the frontier fades into the ground nobody claims. An authored year's frontier
 * runs with its territory on its left, north up (`core/editor/atlasBorders`), and a positive offset falls on its right.
 * @param frontier - the frontier's runs
 * @param style - how to dress them
 * @returns the passes, in draw order
 */
export function frontierStrokes(
  frontier: RegionBorders['frontier'],
  style: BorderStrokeStyle
): ComposedStroke[] {
  const segments = polylinesToSegments(frontier)
  const beside = (times: number): UvSegment[] =>
    polylinesToSegments(frontier.map((line) => offsetPolyline(line, style.frontierSideGap * times)))
  return [
    {
      segments,
      color: style.parchmentColor,
      width: style.frontierFarWidth,
      opacity: style.frontierOpacity,
      role: 'far',
    },
    // Beyond the parchment line, as far again, the same line half gone: the frontier fading into the unclaimed ground.
    {
      segments: beside(2),
      color: style.parchmentColor,
      width: style.frontierSideWidth,
      opacity: style.opacity * style.frontierFadeShare,
      role: 'side',
    },
    {
      segments: beside(1),
      color: style.parchmentColor,
      width: style.frontierSideWidth,
      // The vassals' parchment tone, at the borders' opacity (the dev, 2026-10-29: « comme le zoomé des frontières
      // entre vassaux »), not the fainter frontier's.
      opacity: style.opacity,
      role: 'side',
    },
    {
      segments,
      color: style.frontierColor,
      width: style.frontierWidth,
      opacity: style.frontierOpacity,
      role: 'frontier',
    },
  ]
}
