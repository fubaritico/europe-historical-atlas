/**
 * The gestures, as operations on a {@link YearDocument}. Pure arithmetic over arrays — no canvas, no DOM,
 * exercisable with literals.
 *
 * Every one of them respects the document's invariant: **the anchor table only grows.** Moving a point
 * writes into it, deleting a ring or a territory writes only to the lists of indices, and the renumbering
 * happens once at save.
 */

import { outlineFloor, pushRing, setRingOpen } from '../data/outlines'
import { effectiveSuzerains, vassalsOf, wouldExceedHomageDepth } from '../data/paintOrder'
import { MIN_RING_ANCHORS, referencedAnchors } from '../data/yearDocument'

import type { Provenance } from '../data/provenance'
import type { YearDocument } from '../data/yearDocument'
import type { YearTerritory } from '../data/yearFormat'

/** What removing a territory touched, in the terms the status bar reports. */
export interface RemovalReport {
  /** How many rings the territory held. */
  rings: number
  /** Anchors still held by someone else — untouched, and the reason nothing moved. */
  anchorsKept: number
  /** Anchors nothing points at any more. They leave the file at save, not now. */
  anchorsOrphaned: number
  /** Pair borders that named it and went with it. */
  bordersDropped: number
}

/**
 * Add a point to the table and return its id, which is its index.
 * @param doc - the document to edit
 * @param point - the `[longitude, latitude]` pair
 * @param sourceId - which declared provenance it came from
 * @returns the new anchor's index
 */
export function addAnchor(doc: YearDocument, point: [number, number], sourceId: number): number {
  doc.anchors.push([point[0], point[1]])
  doc.anchorSource.push(sourceId)
  return doc.anchors.length - 1
}

/**
 * Move a point.
 *
 * Every ring holding this index follows, in this one write — which is the whole purpose of storing indices
 * rather than coordinates. Two outlines over the same run cannot come apart, because there is nothing to
 * come apart.
 * @param doc - the document to edit
 * @param index - the anchor to move
 * @param point - where to put it
 * @returns `true` when the anchor existed
 */
export function moveAnchor(doc: YearDocument, index: number, point: [number, number]): boolean {
  return moveAnchors(doc, [{ index, to: point }])
}

/** One anchor's move: which, and where to, as `[longitude, latitude]`. */
export interface AnchorMove {
  /** The anchor. */
  index: number
  /** Where it goes. */
  to: [number, number]
}

/**
 * Move several anchors at once — `s03`'s *"all twelve move together … committed as one undo step"*.
 * Every ring holding any of them follows, an anchor being one index in all of them.
 *
 * **All or nothing**: an index past the table refuses the whole move before anything is written, so a
 * refused gesture never leaves half the selection moved with no step to undo it.
 * @param doc - the document to edit
 * @param moves - the anchors and where each goes
 * @returns `false` when a move names no anchor, or there is no move at all — and nothing moved
 */
export function moveAnchors(doc: YearDocument, moves: readonly AnchorMove[]): boolean {
  if (moves.length === 0) return false
  if (moves.some((move) => move.index < 0 || move.index >= doc.anchors.length)) return false
  for (const move of moves) doc.anchors[move.index] = [move.to[0], move.to[1]]
  return true
}

/**
 * How many paths hold an anchor.
 *
 * What the status bar reports and what a delete confirmation needs: "96 anchors · 2 paths" is this count,
 * and it is the difference between removing a line and moving someone else's border.
 * @param doc - the document
 * @param index - the anchor to count
 * @returns the number of rings, declared gaps and dressed runs holding it
 */
export function pathsHolding(doc: YearDocument, index: number): number {
  let held = 0
  for (const claim of doc.claims)
    for (const ring of claim.rings) if (ring.includes(index)) held += 1
  for (const gap of doc.deliberateGaps) if (gap.ring.includes(index)) held += 1
  for (const run of doc.runs) if (run.run.includes(index)) held += 1
  return held
}

/**
 * Add a territory to the year's registry, with no territory.
 *
 * Territory-less is the normal starting state, not a transient one: at 1100 OHM gives the Kingdom of France
 * its identity and no geometry at all.
 *
 * **Where it lands in the stacking order** (CARTO-242, the dev's call of 2026-10-17): the territories list is the
 * order, back to front, **read by sibling groups** — territories owing the same suzerain (`stacking.ts`). By
 * default the new territory goes to the end of the list: the front of its group, the top of it in `{Territories}`.
 * Given `inFrontOf` **and the two are siblings**, it goes right after that territory in the list: just in front of
 * it, so a group of neighbours drawn one after another stays together without being moved by hand. Not
 * siblings — the new territory owes another suzerain — the list position near the target would say nothing about
 * its rank in its own group, so it takes the default. An `inFrontOf` naming no territory of the year is the same
 * as none: the target is an id that may cease to resolve (a territory deleted, an undo), a legitimate state.
 *
 * **A suzerain that would seat the territory deeper than `MAX_HOMAGE_DEPTH` is refused** — as in
 * {@link updateTerritory}: the document is the authority, and the reader would refuse the year once saved.
 * **So is a suzerain that would close a loop of homage** — itself, or a territory that already owes it.
 * @param doc - the document to edit
 * @param territory - the identity to add
 * @param inFrontOf - the territory to place it just in front of when they are siblings, or `null`
 * @returns `false` when the id is already taken, which is refused rather than merged, or the suzerain would
 *   exceed the depth of homage or close a loop — and nothing changed
 */
export function addTerritory(
  doc: YearDocument,
  territory: YearTerritory,
  inFrontOf: string | null = null
): boolean {
  if (doc.territories.some((existing) => existing.id === territory.id)) return false
  if (wouldLoopHomage(doc, territory.id, territory.suzerain)) return false
  if (wouldExceedHomageDepth(doc.territories, territory.id, territory.suzerain)) return false
  doc.territories.push({ ...territory })
  if (inFrontOf === null) return true
  const anchor = doc.territories.findIndex((existing) => existing.id === inFrontOf)
  const suzerains = effectiveSuzerains(doc.territories)
  if (anchor === -1 || suzerains.get(inFrontOf) !== suzerains.get(territory.id)) return true
  const added = doc.territories.pop()
  if (added !== undefined) doc.territories.splice(anchor + 1, 0, added)
  return true
}

/**
 * Whether making `suzerain` the lord of `territoryId` would close a loop of homage — the territory itself, or
 * one of its own vassals, at any depth.
 * @param doc - the document
 * @param territoryId - the territory whose suzerain changes
 * @param suzerain - the suzerain proposed, or `null`
 * @returns `true` when `suzerain` is the territory itself or one of its vassals (`vassalsOf`)
 */
export function wouldLoopHomage(
  doc: YearDocument,
  territoryId: string,
  suzerain: string | null
): boolean {
  if (suzerain === null) return false
  return suzerain === territoryId || vassalsOf(doc.territories, territoryId).has(suzerain)
}

/**
 * Change a territory's properties — `s07`'s *"reopen a territory's form and change it"*. **Its id stays**:
 * claims, vassals, borders and colours point at it, and `s07` keeps *"the same territory, with the same
 * id"*. The territory keeps its place in the list, so its place in the stack (`s16`).
 *
 * **A loop of homage is refused here**, not only by the form's list: the document is the authority, and
 * a loop would leave `paintOrder` painting the territories last and `documentFaults` saying so forever.
 *
 * **So is a chain deeper than `MAX_HOMAGE_DEPTH`** — counting the vassals below the territory, which go down
 * with it: the reader refuses such a year, so saving it would lose the author's work at the next load.
 * @param doc - the document to edit
 * @param territory - the new properties, under the id of the territory to change
 * @returns `false` when no territory has that id, or the suzerain would close a loop or exceed the depth of
 *   homage — and nothing changed
 */
export function updateTerritory(doc: YearDocument, territory: YearTerritory): boolean {
  const at = doc.territories.findIndex((existing) => existing.id === territory.id)
  if (at < 0 || wouldLoopHomage(doc, territory.id, territory.suzerain)) return false
  if (wouldExceedHomageDepth(doc.territories, territory.id, territory.suzerain)) return false
  doc.territories[at] = { ...territory }
  return true
}

/**
 * Close a ring for a territory, from a list of anchors already placed.
 * @param doc - the document to edit
 * @param territoryId - who is drawing
 * @param ring - the anchor indices, in order, closure implied
 * @returns `false` when the territory is unknown or the ring cannot enclose an area
 */
export function closeRing(doc: YearDocument, territoryId: string, ring: number[]): boolean {
  return placeRing(doc, territoryId, ring, false)
}

/**
 * Give a territory a ring, closed or open (`editor/outlines.ts`).
 * @param doc - the document to edit
 * @param territoryId - who is drawing
 * @param ring - the anchor indices, in order
 * @param open - whether the author left it open — a line of two points stands, a closed ring needs three
 * @returns `false` when the territory is unknown, an index is not an anchor, or the ring is under its floor
 */
function placeRing(doc: YearDocument, territoryId: string, ring: number[], open: boolean): boolean {
  if (ring.length < outlineFloor(open)) return false
  if (!doc.territories.some((territory) => territory.id === territoryId)) return false
  if (ring.some((index) => index < 0 || index >= doc.anchors.length)) return false
  let claim = doc.claims.find((existing) => existing.territory === territoryId)
  if (claim === undefined) {
    claim = { territory: territoryId, rings: [] }
    doc.claims.push(claim)
  }
  pushRing(claim, [...ring], open)
  return true
}

/**
 * The id of a provenance, declaring it on first use.
 *
 * Matched on **name and licence together**: the same words under another licence are another source,
 * and folding them would put a stretch under terms it was not reported under.
 * @param doc - the document to edit
 * @param provenance - what the geometry was taken from, and under what terms
 * @returns the id anchors of that provenance carry
 */
export function declareSource(doc: YearDocument, provenance: Provenance): number {
  const known = doc.sources.find(
    (source) => source.name === provenance.name && source.licence === provenance.licence
  )
  if (known) return known.id
  const id = doc.sources.reduce((next, source) => Math.max(next, source.id + 1), 0)
  doc.sources.push({ id, name: provenance.name, licence: provenance.licence })
  return id
}

/** Where geometry was taken from and under what terms — defined beside its reader, `data/provenance`. */
export type { Provenance }

/** One point of an outline drawn by hand, with where it was taken from. */
export interface OutlinePoint {
  /** `[longitude, latitude]`. */
  at: readonly [number, number]
  /**
   * Its provenance — a point placed by eye and a point snapped onto the coast are recorded under
   * different sources, and one ring may hold both.
   */
  provenance: Provenance
  /**
   * An anchor already in the document that this point **is** — a neighbour's, met along a shared
   * border. Reused by its index, never copied: two outlines over one anchor are one border, and a copy
   * would drift from it at the first move (`H-06`). `null` or absent for a new point.
   */
  anchor?: number | null
}

/**
 * Give a territory a closed outline drawn point by point — what the Pen commits when the ring closes.
 *
 * **The whole outline enters at once, and only when it closes** (the dev's call, 2026-10-11): until then
 * it is the session's, not the document's, so ‹escape› has nothing to take back and one `ctrl+z` removes
 * the lot — `H-10`'s *one gesture is one step*, applied to the outline. Refusals are checked **before**
 * anything is written, so a refused outline leaves no anchor and no source behind.
 *
 * **Or an open one** (the dev, 2026-11-05): the Pen commits the outline it holds when the author changes territory,
 * closed or not, and a pasted piece with nothing to merge into stays open (`files/plans/cartographer/open-outlines.md`).
 * @param doc - the document to edit
 * @param territoryId - who the outline is drawn for
 * @param points - each anchor, in order, with its own provenance
 * @param open - whether the outline is left open
 * @returns `false` when the territory is unknown, the points are under the outline's floor, or a point names an
 *   anchor the document does not hold — and nothing was written
 */
export function addOutline(
  doc: YearDocument,
  territoryId: string,
  points: readonly OutlinePoint[],
  open: boolean
): boolean {
  if (points.length < outlineFloor(open)) return false
  if (!doc.territories.some((territory) => territory.id === territoryId)) return false
  const ring = anchorsFor(doc, points)
  return ring !== null && placeRing(doc, territoryId, ring, open)
}

/**
 * The anchors some outline points are: an existing anchor by its index, a new point added under its own provenance.
 * **The one place a drawn or pasted point becomes an anchor** — and every index is checked before the first point is
 * added, so a refusal leaves no anchor and no source behind.
 * @param doc - the document, gaining the new points
 * @param points - the points, in order
 * @returns their anchors, or `null` when a point names an anchor the document does not hold — nothing written
 */
export function anchorsFor(doc: YearDocument, points: readonly OutlinePoint[]): number[] | null {
  const count = doc.anchors.length
  const outside = (point: OutlinePoint): boolean =>
    typeof point.anchor === 'number' && !(point.anchor >= 0 && point.anchor < count)
  if (points.some(outside)) return null
  return points.map((point) =>
    typeof point.anchor === 'number'
      ? point.anchor
      : addAnchor(doc, [point.at[0], point.at[1]], declareSource(doc, point.provenance))
  )
}

/**
 * Put back an outline the Pen resumed (`open-outlines.md`, the dev, 2026-11-05: *"stop it, resume it"*): the ring at
 * its position replaced by the points in hand, open or now closed, in place — the claim's other rings keep theirs.
 * Refusals are checked **before** anything is written, as {@link addOutline}'s.
 * @param doc - the document to edit
 * @param territoryId - whose outline
 * @param at - the ring's position in the territory's claim
 * @param expected - the anchors the ring held when the Pen took it up — a ring that changed since is not replaced
 * @param points - each anchor, in order, with its own provenance
 * @param open - whether the outline stays open
 * @returns `false` when the territory holds no such ring, it changed since, the points are under the floor, or a point
 *   names an anchor the document does not hold — and nothing was written
 */
export function replaceOutline(
  doc: YearDocument,
  territoryId: string,
  at: number,
  expected: readonly number[],
  points: readonly OutlinePoint[],
  open: boolean
): boolean {
  const claim = doc.claims.find((existing) => existing.territory === territoryId)
  const ring = claim?.rings[at]
  if (claim === undefined || ring === undefined) return false
  if (ring.length !== expected.length || ring.some((index, i) => index !== expected[i]))
    return false
  if (points.length < outlineFloor(open)) return false
  const anchors = anchorsFor(doc, points)
  if (anchors === null) return false
  claim.rings[at] = anchors
  setRingOpen(claim, at, open)
  return true
}

/**
 * Give one territory a path running over another's anchors.
 *
 * **The list is duplicated, the anchors are not** — the dev's own mechanism, and the condition the whole
 * thing turns on. Reversed, because two owners walk their shared boundary in opposite directions. Copying
 * the points instead would put the two outlines on independent geometry and bring back the sliver that
 * deriving borders from the raster abolished at render time.
 * @param doc - the document to edit
 * @param run - the anchor indices to reuse, in the source's order
 * @param intoTerritory - who gains the path
 * @returns `false` when the territory is unknown or the run cannot enclose anything
 */
export function duplicateRun(doc: YearDocument, run: number[], intoTerritory: string): boolean {
  if (run.length < MIN_RING_ANCHORS) return false
  if (!doc.territories.some((territory) => territory.id === intoTerritory)) return false
  if (run.some((index) => index < 0 || index >= doc.anchors.length)) return false
  return closeRing(doc, intoTerritory, [...run].reverse())
}

/**
 * Split a removed claim's anchors into those someone else still holds and those nothing does.
 * @param held - the anchors the removed claim used
 * @param doc - the document, already without that claim
 * @returns how many were kept, and how many are orphaned
 */
function accountForAnchors(
  held: ReadonlySet<number>,
  doc: YearDocument
): { anchorsKept: number; anchorsOrphaned: number } {
  const stillLive = referencedAnchors(doc)
  let anchorsKept = 0
  for (const index of held) if (stillLive.has(index)) anchorsKept += 1
  return { anchorsKept, anchorsOrphaned: held.size - anchorsKept }
}

/**
 * Remove a territory from the year: its identity, its claim, and the borders that named it.
 *
 * **It never touches the anchor table, and that is the point.** A vanished territory's coastline anchors are
 * its neighbour's too; deleting them would move a border nobody edited, on screen, with no error — the
 * sliver by the back door. What goes is the *claim*: the lists of indices. Anchors nothing holds any more
 * leave at save, through the one renumbering, counted here so the author is told.
 *
 * Dressed **runs are left alone**, even when every anchor under them is now orphaned: a hand-set stroke is
 * a decision, and dropping it here would undo it silently. It shows in `{Overrides}` as orphaned.
 *
 * A vassal of the removed territory is left **sovereign rather than dangling**: an id pointing at nothing is a
 * consistency failure the file could not be reopened with.
 * @param doc - the document to edit
 * @param territoryId - who to remove
 * @returns what it touched, or `null` when the territory was not there
 */
export function removeTerritory(doc: YearDocument, territoryId: string): RemovalReport | null {
  const index = doc.territories.findIndex((territory) => territory.id === territoryId)
  if (index === -1) return null

  const claim = doc.claims.find((existing) => existing.territory === territoryId)
  const held = new Set<number>()
  if (claim) for (const ring of claim.rings) for (const i of ring) held.add(i)

  doc.territories.splice(index, 1)
  doc.claims = doc.claims.filter((existing) => existing.territory !== territoryId)
  const before = doc.pairs.length
  doc.pairs = doc.pairs.filter((pair) => !pair.between.includes(territoryId))
  for (const territory of doc.territories)
    if (territory.suzerain === territoryId) territory.suzerain = null

  return {
    rings: claim?.rings.length ?? 0,
    ...accountForAnchors(held, doc),
    bordersDropped: before - doc.pairs.length,
  }
}
