import { casingFor } from '@europe-historical-atlas/core/data/borderHands'

import type { BorderDisplay } from '@europe-historical-atlas/core/data/borderDisplay'
import type { BorderHand } from '@europe-historical-atlas/core/data/borderHands'

/**
 * One border drawn — beside the painter, which calls it in its order, the layer's opacity set (CARTO-602, moved here
 * with CARTO-665 when the author's ink and weight came in).
 *
 * As the atlas draws them at its closest zoom (the dev, 2026-11-30: *"exactement les mêmes règles … de frontières"*):
 * between states a light core inside a dark casing, faint, dashed where the hand is dotted or dashed as the atlas dashes
 * it, doubled by a thin casing line down the core; between vassals one thin black line, barely there; against
 * unclaimed ground the frontier's one brown stroke. **The author's ink and weight** (CARTO-665), as the atlas's
 * `borderStrokes.withInk`: the ink in the core, the casing at the other end of the lightness scale, every width times
 * the weight, opaque. **The author's opacity**, when he set one, in place of both (the dev, 2026-12-08: *"qu'on puisse
 * définir l'opacité dans le style de la frontière"*).
 */

/** A point on screen, in device pixels. */
type Point = readonly [number, number]

/** What a border is painted with — the painter's context, declared here so the two files do not import each other. */
export interface BorderCanvas {
  /** Start a new path. */
  beginPath: () => void
  /** Move the pen without drawing. */
  moveTo: (x: number, y: number) => void
  /** Draw to a point. */
  lineTo: (x: number, y: number) => void
  /** Stroke the current path. */
  stroke: () => void
  /** The dash pattern of what is stroked next. */
  setLineDash: (segments: number[]) => void
  /** The stroke's colour. */
  strokeStyle: string | CanvasGradient | CanvasPattern
  /** The stroke's width. */
  lineWidth: number
  /** The opacity of what is drawn next. */
  globalAlpha: number
}

/** Which of the atlas's three strokes a border takes. */
export type BorderKind = 'state' | 'vassal' | 'frontier'

/**
 * The dash pattern of a hand, scaled to the stroke it dresses — a dotted hand dashed, as the atlas draws it
 * (`data/atlasBorders`, which has no dot pattern; CARTO-602).
 * @param pattern - the hand's pattern
 * @param width - the stroke's width
 * @returns the segments for `setLineDash`; empty for a continuous line
 */
export function dashOf(pattern: BorderHand['pattern'], width: number): number[] {
  return pattern === 'dashed' || pattern === 'dotted' ? [width * 6, width * 3] : []
}

/**
 * Stroke an open run of points once.
 * @param ctx - the context
 * @param points - the run, in screen pixels
 */
function strokeRun(ctx: BorderCanvas, points: readonly Point[]): void {
  const first = points[0]
  if (first === undefined) return
  ctx.beginPath()
  ctx.moveTo(first[0], first[1])
  for (const point of points.slice(1)) ctx.lineTo(point[0], point[1])
  ctx.stroke()
}

/**
 * Draw one border, its layer's opacity already in `ctx.globalAlpha`. A hand of pattern `none` is the caller's to skip.
 * **An inked line is drawn opaque here**, unlike the atlas (the dev, 2026-12-07: *"je parle dans l'atlas … pas dans le
 * cartographeur, sinon c'est plus ce qu'on pose"*): the author sees the ink he laid; the atlas draws it at the rule's
 * opacity (`borderStrokes.withInk`).
 * @param ctx - the context
 * @param border - its points on screen, its hand and its kind
 * @param border.points - the run, in screen pixels
 * @param border.hand - how it is drawn, the author's ink and weight included
 * @param border.kind - which of the three strokes it takes
 * @param display - the three strokes' colours, widths and opacities
 */
export function paintBorder(
  ctx: BorderCanvas,
  border: { points: readonly Point[]; hand: BorderHand; kind: BorderKind },
  display: BorderDisplay
): void {
  const { points, hand, kind } = border
  const layerOpacity = ctx.globalAlpha
  const inked = hand.color !== null
  // The author's opacity when he set one (the dev, 2026-12-08); else an inked line opaque, the rule's otherwise.
  const opacityOf = (rule: number): number => hand.opacity ?? (inked ? 1 : rule)
  if (kind !== 'state') {
    const line = kind === 'vassal' ? display.vassal : display.frontier
    ctx.globalAlpha = layerOpacity * opacityOf(line.opacity)
    ctx.setLineDash([])
    ctx.strokeStyle = hand.color ?? line.color
    // A weight the author chose is a thickness of its own, the same on any border: the state's edge times it, never
    // a factor of this thin line (the dev, 2026-12-09). Unset, the rule's.
    ctx.lineWidth = hand.scale === null ? line.width : display.state.edgeWidth * hand.scale
    strokeRun(ctx, points)
    return
  }
  const { state } = display
  const edgeColor = hand.color === null ? state.edgeColor : casingFor(hand.color)
  const scale = hand.scale ?? 1
  const edgeWidth = state.edgeWidth * scale
  const coreWidth = state.coreWidth * scale
  ctx.globalAlpha = layerOpacity * opacityOf(state.opacity)
  ctx.setLineDash(dashOf(hand.pattern, edgeWidth))
  ctx.strokeStyle = edgeColor
  ctx.lineWidth = edgeWidth
  strokeRun(ctx, points)
  ctx.strokeStyle = hand.color ?? state.coreColor
  ctx.lineWidth = coreWidth
  strokeRun(ctx, points)
  if (hand.pattern === 'double') {
    ctx.strokeStyle = edgeColor
    ctx.lineWidth = coreWidth / 3
    strokeRun(ctx, points)
  }
}
