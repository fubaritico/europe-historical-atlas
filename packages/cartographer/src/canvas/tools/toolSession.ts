import { isRingOpen, ringNeighboursAt } from '@europe-historical-atlas/core/data/outlines'
import { extentMembers } from '@europe-historical-atlas/core/editor/extent'

import { normaliseRect } from '../../geometry/marquee'
import { isClosingOffered } from '../../geometry/ringClosure'
import { isPenTool } from '../../state/toolSlice'

import type { LineVertex } from '../../geometry/lineSnap'
import type { Rect } from '../../geometry/marquee'
import type { ResumedOutline } from '../../state/outlineActions'
import type { EditorTool } from '../../state/toolSlice'
import type { Point } from '../../viewport/viewport'
import type { CanvasMessageKey } from '../i18n'
import type { YearDocument } from '@europe-historical-atlas/core/data/yearDocument'
import type { Provenance } from '@europe-historical-atlas/core/editor/documentEdits'
import type { Translate } from '@europe-historical-atlas/core/i18n/catalogue'
/** A point of the outline in progress: where, and what it was taken from. */
export interface SessionPoint {
  /** `[longitude, latitude]`. */
  at: [number, number]
  /** Reported by eye, or snapped onto the coast or a river. */
  provenance: Provenance
  /**
   * The anchor of the document this point **is**, when the Pen snapped onto one — a neighbour's, met
   * along a shared border. Closing the ring reuses it by index; `null` for a new point.
   */
  anchor: number | null
}

/**
 * What the two tools hold between two clicks — the session's half of a gesture, never the document's.
 *
 * **None of this enters the undo line**, and it is the same rule as the active tool's (`s99`): the outline
 * in progress is not yet anything a year contains — ‹escape› throws it away, ‹backspace› takes back a
 * point, and only closing it writes to the document, as one step. The selection and a drag in progress are
 * pointers into the document, not facts of it.
 *
 * **Pure, and everything here is exercised with literals**: the controller holds one of these and asks
 * these functions what a gesture means; it never decides anything itself.
 */
export interface ToolSession {
  /** The Pen's outline in progress, in the order placed, each point with its provenance. */
  outline: SessionPoint[]
  /**
   * The anchors the white arrow has selected, in the order taken — a click takes one, ‹shift›+click adds
   * or drops one, the marquee takes those it covers (`s03`). Empty when nothing is selected.
   */
  selected: number[]
  /**
   * The edge the white arrow selected — the line between two anchors of the target's outline, clicked (CARTO-397) —
   * which ‹delete› erases. `null` when none is; a handle or a marquee taken drops it, as ‹escape› does.
   */
  edge: [number, number] | null
  /**
   * A press of the white arrow off any handle and any stretch, not yet decided (the dev, 2026-10-12):
   * released where it began, it is a click — choose the territory under it, or deselect; dragged, it is a
   * marquee. Deciding on release is what lets a marquee start on the sea without deselecting first.
   */
  pending: { at: [number, number]; shift: boolean } | null
  /** The marquee being dragged, corner to corner, in screen pixels — `null` when none is. */
  marquee: { from: [number, number]; to: [number, number] } | null
  /** The anchor under the button while it is held — what a drag would move. `null` once released. */
  grabbed: number | null
  /** The anchor being dragged and where it would land, in degrees — `null` when nothing is moving. */
  moving: { index: number; to: [number, number] } | null
  /**
   * What the anchor being dragged alone would weld onto if released here — a neighbour's anchor or
   * stretch (`H-37`); `null` when it would only move.
   */
  weld: WeldOffer | null
  /**
   * The points an undo put back in hand when it reopened a closed outline — `null` otherwise. A redo
   * closes the ring again only while the outline in hand is still exactly these; once the author has
   * changed it, the outline is theirs and a redo does not overwrite it.
   */
  reopened: SessionPoint[] | null
  /**
   * The layer vertex the last snapped click landed on — where the next snapped click's stretch starts.
   * `null` once a point was placed any other way, or the outline changed under it.
   */
  snap: SnapVertex | null
  /**
   * The layer vertex the outline's first point was snapped onto, and that point — what lets the click
   * that closes the ring lay the rest of the coast back to it, as any snapped click does (the dev, Danish
   * islands, 2026-10-14). Held by the point itself, so an outline whose first point changed simply stops
   * matching (`closingStretch`); `null` when the first point was not snapped.
   */
  start: { vertex: SnapVertex; point: SessionPoint } | null
  /**
   * The stretches the Pencil laid, one per drag, oldest first — what lets ‹ctrl+Z› take a whole stroke
   * back, as Illustrator does. Held by the points themselves, not by positions, so an outline changed by
   * any other gesture simply stops matching and the stroke is forgotten (`takeBackStroke`).
   */
  strokes: PencilStroke[]
  /** The Pencil's drag in progress: when and where it last placed a point — `null` between drags. */
  drawing: PencilSample | null
  /**
   * The open outline the Pen took up by one of its ends (`open-outlines.md`, the dev, 2026-11-05: *"stop it, resume
   * it"*) — whose, where, and what it held — so the outline in hand is put back in its place, open or closed;
   * `null` for a new outline.
   */
  resumed: (ResumedOutline & { territory: string }) | null
}

/**
 * A weld on offer under a dragged anchor: onto another territory's anchor, or onto a point of another
 * territory's stretch — where, in degrees, so the drag shows the anchor where it will land.
 */
export type WeldOffer =
  | { kind: 'anchor'; into: number; at: [number, number] }
  | { kind: 'stretch'; a: number; b: number; at: [number, number] }

/** A stretch of the outline laid by one Pencil drag: its first and its last point, by identity. */
export interface PencilStroke {
  /** The point the drag began with. */
  first: SessionPoint
  /** The last point it placed. */
  last: SessionPoint
}

/** The Pencil's last sample: when, and where on screen. */
export interface PencilSample {
  /** The event's time stamp, in milliseconds. */
  time: number
  /** The pointer, in screen pixels. */
  at: [number, number]
  /** How many samples fell off the map during this drag — said once, at its end. */
  offMap: number
  /** The stroke this drag is laying — `null` until its first point lands on the map. */
  stroke: PencilStroke | null
  /** Whether this drag reached a coast or a river and switched the Pen — undone if the drag is cancelled. */
  reached: boolean
}

/**
 * The vector layer the Pen follows when it snaps: the shore, or the rivers (`s02`'s ⟨snap to coast⟩,
 * ⟨snap to river⟩) — two of `s00`'s {Layers}.
 */
export type SnapLayer = 'coast' | 'river'

/**
 * A vertex of a layer: which layer, which of its lines, which point. The layer is part of it so a stretch
 * is only ever run along the line the last click landed on — a coast contour and a river share indices.
 */
export interface SnapVertex extends LineVertex {
  /** The layer the line belongs to. */
  layer: SnapLayer
}

/**
 * A session with nothing in hand — what every tool change and every change of target returns to.
 * @returns an empty session
 */
export function idleSession(): ToolSession {
  return {
    outline: [],
    selected: [],
    edge: null,
    pending: null,
    marquee: null,
    grabbed: null,
    moving: null,
    weld: null,
    reopened: null,
    snap: null,
    start: null,
    strokes: [],
    drawing: null,
    resumed: null,
  }
}

/**
 * A document's anchor as a point of the outline in progress: its coordinates, the provenance it was
 * recorded under, and its index — so closing the ring reuses it rather than copying it.
 *
 * The one conversion, for joining a neighbour's anchor and for reopening a closed ring alike (ARCH-102 /
 * QUAL-001). `null` when the document cannot describe it — no such anchor, or a source it does not
 * declare; the caller says so, never a made-up provenance.
 * @param document - the year
 * @param index - the anchor
 * @returns the session point, or `null`
 */
export function sessionPointOf(document: YearDocument, index: number): SessionPoint | null {
  const at = document.anchors[index]
  const source = document.sources.find((declared) => declared.id === document.anchorSource[index])
  if (at === undefined || source === undefined) return null
  return {
    at: [at[0], at[1]],
    provenance: { name: source.name, licence: source.licence },
    anchor: index,
  }
}

/**
 * Take back the last Pencil stroke whole, when the outline ends on it — ‹ctrl+Z› after a drag removes
 * the drag, not its last point (the dev, 2026-10-11, as Illustrator does).
 *
 * **The newest stroke is only looked at, not dropped, when points sit on top of it** (QUAL-001): a Pen
 * click after a stroke is taken back by itself, and the next ‹ctrl+Z› still takes the stroke whole. A
 * stroke is forgotten only once its points are gone — ‹backspace› ate into it, the outline was emptied —
 * and the caller then takes one point. A drag still laying onto a stroke taken back starts a new one.
 * @param session - the session, mutated in place
 * @returns `true` when a stroke was taken back
 */
export function takeBackStroke(session: ToolSession): boolean {
  for (let stroke = session.strokes.at(-1); stroke !== undefined; stroke = session.strokes.at(-1)) {
    const start = session.outline.indexOf(stroke.first)
    if (start < 0 || !session.outline.includes(stroke.last)) {
      session.strokes.pop()
      continue
    }
    if (session.outline.at(-1) !== stroke.last) return false
    session.outline.splice(start)
    session.strokes.pop()
    session.snap = null
    if (session.drawing?.stroke === stroke) session.drawing.stroke = null
    return true
  }
  return false
}

/**
 * Empty the outline in hand — closed into the document, or let go with ‹escape› — and everything that
 * only meant something about it: the snap it ended on, the strokes it was laid in, the outline an undo
 * reopened. A Pencil drag still under the button goes on, into a new stroke.
 * @param session - the session, mutated in place
 */
export function clearOutline(session: ToolSession): void {
  session.outline = []
  session.reopened = null
  session.snap = null
  session.start = null
  session.strokes = []
  session.resumed = null
  if (session.drawing !== null) session.drawing.stroke = null
}

/**
 * Drop the gesture in progress — the outline being drawn, the anchor being dragged — and keep the
 * selection, which is a pointer the author chose and not a gesture.
 *
 * **One place for "the gesture in progress"** (ARCH-001, found in review): the undo and the redo both
 * start here, so neither can rewind the document under a half-done gesture that would then be written on
 * top of it.
 * @param session - the session, mutated in place
 * @returns `true` when there was a gesture in progress to drop
 */
export function abandonGesture(session: ToolSession): boolean {
  const busy = session.outline.length > 0 || dropDrag(session)
  session.outline = []
  session.reopened = null
  session.snap = null
  session.start = null
  session.strokes = []
  session.drawing = null
  session.resumed = null
  return busy
}

/**
 * Drop the white arrow's gesture in progress — an anchor dragged, a press not yet decided, a marquee —
 * and nothing else: the selection is a pointer the author chose, not a gesture.
 * @param session - the session, mutated in place
 * @returns `true` when one was in progress
 */
export function dropDrag(session: ToolSession): boolean {
  const busy =
    session.moving !== null ||
    session.grabbed !== null ||
    session.pending !== null ||
    session.marquee !== null
  session.moving = null
  session.weld = null
  session.grabbed = null
  session.pending = null
  session.marquee = null
  return busy
}

/**
 * The anchors the tools may act on: those of the drawing target's rings, each once.
 *
 * **Only the target's, and that is the dev's inversion of Illustrator** (2026-10-08): you choose *whose*
 * points first, then you act — so the arrow cannot pick up a neighbour's anchor by accident, and a shared
 * anchor is reachable because the target holds it too.
 * @param document - the document to read
 * @param target - the resolved target's id, or `null`
 * @returns anchor indices, ascending
 */
export function targetHandles(document: YearDocument, target: string | null): number[] {
  if (target === null) return []
  return ascending(anchorsHeldBy(document, (territory) => territory === target))
}

/**
 * Every anchor any outline holds — where a retrace may start and end for a territory that has no ground yet
 * (`retrace.ts`, the dev, 2026-11-13: Upper Lotharingia taken out of the Empire along its borders).
 * @param document - the document to read
 * @returns the anchor indices, ascending
 */
export function everyHandle(document: YearDocument): number[] {
  return ascending(anchorsHeldBy(document, () => true))
}

/**
 * Every anchor held by the territories a test accepts — **the one walk over the claims**, which
 * {@link targetHandles}, {@link extentHandles} and {@link neighbourAnchors} share (review ARCH-101, 2026-10-15).
 * @param document - the document to read
 * @param holds - whether a territory's rings count
 * @returns the anchor indices, each once
 */
function anchorsHeldBy(document: YearDocument, holds: (territory: string) => boolean): Set<number> {
  const held = new Set<number>()
  for (const claim of document.claims)
    if (holds(claim.territory))
      for (const ring of claim.rings) for (const index of ring) held.add(index)
  return held
}

/**
 * A set of anchor indices as an ascending list.
 * @param indices - the anchor indices, each once
 * @returns the same indices, sorted ascending
 */
function ascending(indices: ReadonlySet<number>): number[] {
  return [...indices].sort((a, b) => a - b)
}

/**
 * The anchors the white arrow may pick up: the target's own and those of its **extent** outline — a vassal's
 * limit against a foreign territory is the suzerain's limit too, so it is edited from the suzerain (the dev,
 * 2026-10-15).
 *
 * **The limits between the suzerain and its vassals are not offered** (the dev, same evening): an anchor the
 * target shares with one of its vassals is the vassal's to edit, so taking it from the suzerain while clearing
 * its own domain from under the vassals would drag the vassal along. A tripoint against a foreign territory is on
 * the outline and stays; the target's own ring still lying under a vassal, sharing nothing, stays too — it is
 * what the author removes.
 * @param document - the document to read
 * @param target - the resolved target's id, or `null`
 * @param outline - the target's extent outline, as runs of anchor indices
 * @returns anchor indices, ascending, each once
 */
export function extentHandles(
  document: YearDocument,
  target: string | null,
  outline: readonly (readonly number[])[]
): number[] {
  if (target === null) return []
  const vassals = new Set(extentMembers(document, target).slice(1))
  const vassalHeld = anchorsHeldBy(document, (territory) => vassals.has(territory))
  const held = new Set(targetHandles(document, target).filter((index) => !vassalHeld.has(index)))
  for (const run of outline) for (const index of run) held.add(index)
  return ascending(held)
}

/**
 * The anchors a neighbour holds and the target does not — the points the Pen can branch from.
 *
 * **Shown so they can be aimed at** (the dev's walk of 2026-10-13, the Holy Roman Empire along France and
 * Burgundy): a neighbour's outline is drawn as one line, so an anchor reported by eye sits on a bend that
 * can hardly be seen, and the Pen snaps to anchors only — not to the line between them. Following a border
 * meant hitting, within eight pixels, a point nobody could see. The target's own anchors are left out:
 * they already have their handles.
 * @param document - the document to read
 * @param target - the resolved target's id
 * @returns anchor indices, ascending, each once
 */
export function neighbourAnchors(document: YearDocument, target: string): number[] {
  const own = anchorsHeldBy(document, (territory) => territory === target)
  const theirs = anchorsHeldBy(document, (territory) => territory !== target)
  return ascending(new Set([...theirs].filter((index) => !own.has(index))))
}

/**
 * Of some anchors, those the line alone does not reveal: both ring neighbours at least `minGap` away on
 * screen — a bend between two long segments, an anchor reported by eye.
 *
 * **Why not every anchor** (2026-10-13, measured in the dev's Chrome): along a coast or a river the anchors
 * are a few pixels apart, so a dot on each made a solid blue band — the line is visible there anyway, and no
 * click can miss a vertex — and that band swallowed the Pen's own last anchor, a solid blue disc. Dots are
 * for the bends nobody can see.
 * @param document - the document to read
 * @param candidates - the anchors to choose among
 * @param onScreen - every anchor, projected, parallel to the document's table
 * @param minGap - the screen distance below which a neighbour makes the anchor visible
 * @returns the isolated ones, in the order given
 */
export function isolatedAnchors(
  document: YearDocument,
  candidates: readonly number[],
  onScreen: readonly Point[],
  minGap: number
): number[] {
  const wanted = new Set(candidates)
  const near = new Set<number>()
  const minGapSquared = minGap * minGap
  for (const claim of document.claims) {
    for (const [position, ring] of claim.rings.entries()) {
      // An open outline's two ends are not neighbours (open-outlines.md).
      const open = isRingOpen(claim, position)
      ring.forEach((index, at) => {
        if (!wanted.has(index)) return
        const here = onScreen[index]
        for (const other of ringNeighboursAt(ring, at, open)) {
          const there = onScreen[other]
          if (here === undefined || there === undefined) continue
          const dx = here[0] - there[0]
          const dy = here[1] - there[1]
          if (dx * dx + dy * dy < minGapSquared) near.add(index)
        }
      })
    }
  }
  return candidates.filter((index) => !near.has(index))
}

/**
 * The snap dots to show: the neighbours' anchors with the Pen in hand, a target, and a view close enough to
 * draw — none otherwise, so the overview stays a picture of the map (`s17`) and the white arrow, which acts
 * on the target's points alone, is not shown points it cannot take.
 * @param document - the document to read
 * @param tool - the tool in hand
 * @param target - the resolved target's id, or `null`
 * @param tooFar - whether the view is too far out for the tools to act
 * @returns anchor indices, ascending, or none
 */
export function penSnapAnchors(
  document: YearDocument,
  tool: EditorTool,
  target: string | null,
  tooFar: boolean
): number[] {
  if (!isPenTool(tool) || target === null || tooFar) return []
  return neighbourAnchors(document, target)
}

/**
 * The anchors on either side of one, in every ring that holds it — what a drag pulls along.
 * @param document - the document to read
 * @param index - the anchor being moved
 * @returns the neighbouring anchor indices, each once
 */
export function ringNeighbours(document: YearDocument, index: number): number[] {
  const around = new Set<number>()
  for (const claim of document.claims) {
    for (const [position, ring] of claim.rings.entries()) {
      const at = ring.indexOf(index)
      if (at < 0) continue
      // An open outline's end drags one stretch, not a phantom one to its other end (open-outlines.md).
      for (const other of ringNeighboursAt(ring, at, isRingOpen(claim, position))) {
        if (other !== index) around.add(other)
      }
    }
  }
  return [...around]
}

/** The water under a hit, as the canvas's messages name it: the coast, a named river, or an unnamed one. */
export interface WaterWords {
  /** `coast`, `river` or `unnamed` — the messages' `water` select. */
  water: 'coast' | 'river' | 'unnamed'
  /** The river's name, verbatim; empty for the coast and an unnamed river. */
  river: string
}

/** What the status bar's action sentence is computed from. */
export interface ActionInputs {
  /** The tool in hand. */
  tool: EditorTool
  /** The target's name, verbatim — `null` when nobody is aimed at or the target no longer resolves. */
  targetName: string | null
  /** Whether the pointer is over the canvas. */
  onCanvas: boolean
  /** Whether a click would close the outline now. */
  closing: boolean
  /** What the Pen has within reach and would follow — the coast, or a river and its name — or `null`. */
  snapping: WaterWords | null
  /**
   * The layer the Pen follows, or `null` for the free Pen and the Pencil — out of reach, a click places a
   * free point.
   */
  following: SnapLayer | null
  /** The sentence for an existing anchor the Pen is over — `s02`'s branching line — or `null`. */
  joining: string | null
  /** The map's edge or corner a free point would land on (CARTO-257), or `null`. */
  edge: 'edge' | 'corner' | null
  /** Whether a click here inserts an anchor on a stretch of the target — the arrow, or the idle Pen. */
  inserting: boolean
  /** Whether the view is too far out for the drawing tools to act (`H-34`, `viewport/toolReach.ts`). */
  tooFar: boolean
  /** The session. */
  session: ToolSession
  /**
   * ⟨retrace⟩'s own sentence (`retraceView`) — `null` under any other tool, and under ⟨retrace⟩ while the
   * run is drawn with no end anchor under the pointer.
   */
  retracing: string | null
  /** ⟨retrace⟩'s sentence for the end still to click, when its own is not the one (`RetraceView.toEnd`). */
  retracingToEnd?: string | undefined
  /** The canvas's messages, in the page's language. */
  t: Translate<CanvasMessageKey>
}

/**
 * What the Pen is doing, for the territory it draws in.
 * @param inputs - whether closing, joining an anchor, inserting, snapping or following a layer
 * @param targetName - the territory's name, verbatim
 * @returns the sentence
 */
function penSentence(inputs: ActionInputs, targetName: string): string {
  const { t } = inputs
  const name = { name: targetName }
  if (inputs.closing) return t('closing', name)
  if (inputs.joining !== null) return inputs.joining
  if (inputs.inserting) return t('inserting', name)
  // s02 — "Following the coastline for Kingdom of France", "Following the Maas for Kingdom of France".
  if (inputs.snapping !== null) return t('following', { ...name, ...inputs.snapping })
  // CARTO-257 — a free point near the frame lands on its edge, or in its corner.
  if (inputs.edge !== null) return t('drawing', { ...name, edge: inputs.edge })
  // s02's "place points freely", before the click (QUAL-110). The territory is kept: the bar always names
  // whom the action is for.
  if (inputs.following === null) return t('drawing', { ...name, edge: 'none' })
  return t('drawingNoWater', { ...name, layer: inputs.following })
}

/**
 * What ⟨retrace⟩ is doing: its own sentence when it has one (starting, or over an end anchor), otherwise
 * what the click would lay — the water followed, or the end still to click.
 * @param inputs - ⟨retrace⟩'s sentence, and what the Pen's machinery offers under the pointer
 * @param targetName - the territory's name, verbatim
 * @returns the sentence
 */
function retraceSentence(inputs: ActionInputs, targetName: string): string {
  const { t } = inputs
  const name = { name: targetName }
  if (inputs.retracing !== null) return inputs.retracing
  if (inputs.snapping !== null) return t('retracingFollowing', { ...name, ...inputs.snapping })
  if (inputs.joining !== null) return t('retracingNeighbour', name)
  // CARTO-257 — ⟨retrace⟩'s free points are clamped as the Pen's are, and said the same way.
  if (inputs.edge !== null) return t('retracing', { ...name, edge: inputs.edge })
  return inputs.retracingToEnd ?? t('retracingToEnd', name)
}

/**
 * The status bar's description of the action — a verb, and the territory it acts on.
 *
 * **The dev's pattern, 2026-10-08**: present participle, the territory's name verbatim, never its id — so a
 * new gesture needs no new decision. The bar is what guards the mistake the whole drawing target exists
 * for (four hundred anchors in the wrong country), because unlike the transient notice it never leaves.
 * @param inputs - the tool, the target, and the session
 * @returns the sentence, or `null` when no action has a subject to name
 */
export function actionSentence(inputs: ActionInputs): string | null {
  const { tool, targetName, session, t } = inputs
  if (tool === 'navigate') return null
  if (targetName === null) return inputs.onCanvas ? t('selectToDraw') : null
  const name = { name: targetName }
  // H-34: the bar says why the tool is waiting, and still names whom it would act for — *"Zoom in to
  // retrace Almoravids"*.
  if (inputs.tooFar) return t('zoomInTo', { ...name, tool })
  if (tool === 'retrace') return retraceSentence(inputs, targetName)
  if (tool === 'draw') return penSentence(inputs, targetName)
  if (session.moving !== null) return t('moving', name)
  if (inputs.inserting) return t('inserting', name)
  return session.selected.length === 0 ? null : t('selecting', name)
}

/** What the overlay canvas paints, all of it in screen pixels. */
export interface OverlayScene {
  /** The outline in progress. */
  outline: readonly Point[]
  /** Where the rubber band runs to from the last anchor — `null` when it is not drawn. */
  rubberTo: Point | null
  /** Whether the first anchor is offering to close the ring, and should be emphasised. */
  closing: boolean
  /**
   * The anchors being dragged — one, or the whole selection: where each would land, and the anchors its
   * stretches run from (moved too when they are). Empty when nothing is moving.
   */
  moving: readonly { at: Point; from: readonly Point[] }[]
  /** The marquee being dragged, normalised — `null` when none is. Gone on release: no frame (`s03`). */
  marquee: Rect | null
  /**
   * The layer vertex the Pen would snap onto — emphasised before the click — or, under the white arrow,
   * the neighbour's point a dragged anchor would weld onto.
   */
  snapTarget: Point | null
  /** The stretch of layer a click would insert, from the last snapped anchor — the preview. */
  snapPreview: readonly Point[] | null
  /** The stretch ⟨retrace⟩ would replace on a click here, its ends included — `null` when none would be. */
  replaced: readonly Point[] | null
}

/** Everything {@link overlayScene} reads. */
export interface OverlayInputs {
  /** The session. */
  session: ToolSession
  /** The tool in hand. */
  tool: EditorTool
  /** The pointer, in screen pixels — `null` when it is off the canvas. */
  pointer: Point | null
  /** Degrees to screen pixels, through the current view. */
  toScreen: (lonLat: readonly [number, number]) => Point
  /** The document's anchors in screen pixels, parallel to its table. */
  anchors: readonly Point[]
  /** The anchors being dragged and where each would land, on screen — empty when nothing is moving. */
  moves: readonly { index: number; at: Point }[]
  /**
   * The anchors either side of one in its rings — what a moved anchor's stretches run from.
   * @param index - the anchor
   * @returns its neighbours
   */
  neighboursOf: (index: number) => readonly number[]
  /** How near the first anchor, in screen pixels, closes the ring. */
  closeRadius: number
  /** The layer vertex under the pointer, on screen — `null` when not following a layer or out of reach. */
  snapTarget: Point | null
  /** The layer stretch a click would insert, on screen — `null` when the click would only place a point. */
  snapPreview: readonly Point[] | null
  /** The stretch ⟨retrace⟩ would replace, on screen — `null` under any other tool, or when none would be. */
  replaced: readonly Point[] | null
}

/**
 * The anchors being dragged, each with the stretches it pulls — a neighbour that moves too is drawn
 * where it would land, so the selection moves as one shape.
 * @param inputs - the moves, the anchors and their neighbours
 * @returns one entry per moved anchor
 */
function movingPreview(inputs: OverlayInputs): { at: Point; from: Point[] }[] {
  const landed = new Map(inputs.moves.map((move) => [move.index, move.at]))
  return inputs.moves.map((move) => ({
    at: move.at,
    from: inputs
      .neighboursOf(move.index)
      .map((index) => landed.get(index) ?? inputs.anchors[index])
      .filter((point) => point !== undefined),
  }))
}

/**
 * The marquee being dragged, as a rectangle — `null` when none is.
 * @param session - the session
 * @returns the normalised rectangle, in screen pixels
 */
function marqueeRect(session: ToolSession): Rect | null {
  const marquee = session.marquee
  return marquee === null ? null : normaliseRect(marquee.from, marquee.to)
}

/**
 * Whether the first anchor offers to close the outline — under the Pen only: a retrace ends on an anchor
 * of the outline it corrects, never by closing its own run.
 * @param inputs - the tool and the closing radius
 * @param outline - the outline in progress, on screen
 * @param pointer - the pointer under a pen tool, or `null`
 * @returns `true` when a click would close the ring
 */
function closingOffer(
  inputs: OverlayInputs,
  outline: readonly Point[],
  pointer: Point | null
): boolean {
  if (inputs.tool !== 'draw' || pointer === null) return false
  return isClosingOffered(outline, pointer, inputs.closeRadius)
}

/**
 * What the overlay should show for this session and this pointer.
 *
 * The rubber band runs from the last anchor to the pointer only under the Pen, and only while the pointer
 * is on the canvas — off it, a band to the last known position would point at somewhere the author is
 * not aiming.
 * @param inputs - the session, the pointer and the projections
 * @returns the overlay scene
 */
export function overlayScene(inputs: OverlayInputs): OverlayScene {
  const outline = inputs.session.outline.map((point) => inputs.toScreen(point.at))
  const drawing = isPenTool(inputs.tool)
  const pointer = drawing ? inputs.pointer : null
  // The preview replaces the rubber band — it *is* the line the click will lay. Without one, the band
  // runs to the layer vertex the click would snap onto, not to the pointer beside it.
  const bandEnd = inputs.snapTarget ?? pointer
  return {
    outline: drawing ? outline : [],
    rubberTo: outline.length > 0 && inputs.snapPreview === null ? bandEnd : null,
    snapTarget: drawing || inputs.session.weld !== null ? inputs.snapTarget : null,
    snapPreview: drawing ? inputs.snapPreview : null,
    closing: closingOffer(inputs, outline, pointer),
    replaced: drawing ? inputs.replaced : null,
    marquee: marqueeRect(inputs.session),
    moving: movingPreview(inputs),
  }
}
