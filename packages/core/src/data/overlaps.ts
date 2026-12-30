/**
 * Where the territories' outlines overlap — the ground two of them or more cover (CARTO-364).
 *
 * The dev, 2026-11-06: *"if one entity's outline spills over another's, it makes a zone hatched in the colour of the
 * one and of the other"*; four territories one over the other, four hatchings — *"it will never happen, but it must be
 * computed that way"*. So the ground is cut into pieces, each with **every** territory covering it, however many.
 *
 * **A mechanism, not a statement**: an overlap is shown whether it is a slip of the hand or ground two powers held;
 * what it means is the author's to know. Declaring a disputed zone, with its source, is set aside on purpose (the
 * dev: *"restons simples"*). **One exception, which is not one**: a territory over one of its suzerains — at any
 * depth — is a hierarchical tie (`s02`, H-05a), never an overlap.
 *
 * The geometry is `polygon-clipping`'s (MIT, the clipping Turf uses), in longitude and latitude — the document's
 * own coordinates, so the atlas can read the same pieces one day. It can refuse a degenerate shape by throwing;
 * what to do then is the caller's (the Cartographer skips the pair and says so — the dev, 2026-11-06).
 */

import polygonClipping from 'polygon-clipping'

import type { YearDocument } from './yearDocument'
import type { MultiPolygon, Polygon } from 'polygon-clipping'

/** A territory's ground, in longitude and latitude, with the box round it. */
export interface TerritoryShape {
  /** The territory's id. */
  territory: string
  /** Its ground: every ring of every claim it has, even-odd within a claim, the claims together. */
  shape: MultiPolygon
  /** The box round it: west, south, east, north. */
  box: readonly [number, number, number, number]
}

/** One piece of ground two territories or more cover. */
export interface Overlap {
  /** Every territory covering it, in the order their pairs were met; two at least. */
  territories: readonly string[]
  /** The piece, in longitude and latitude. */
  area: MultiPolygon
}

/**
 * A claim's ground: its rings, each closed by the line between its ends when it is open — as the fill is painted
 * (`open-outlines.md`) — and combined even-odd, so a ring inside another is a hole.
 * @param document - the document the claim is in
 * @param claim - the claim
 * @returns its ground; empty when no ring encloses anything
 */
function claimShape(document: YearDocument, claim: YearDocument['claims'][number]): MultiPolygon {
  const polygons: Polygon[] = []
  for (const ring of claim.rings) {
    const points = ring.flatMap((index) => {
      const point = document.anchors[index]
      return point === undefined ? [] : [point]
    })
    // Two points enclose nothing: an open line of two (`OPEN_RING_FLOOR`) has no ground to overlap. Not a refusal —
    // there is nothing to compute; a closed ring holds three by the document's own floor.
    if (points.length < 3) continue
    // An open outline needs nothing more: the clipping closes every ring by the line between its ends, as the fill is
    // painted (`open-outlines.md`).
    polygons.push([points])
  }
  const [first, ...rest] = polygons
  if (first === undefined) return []
  return polygonClipping.xor(first, ...rest)
}

/**
 * The box round a ground.
 * @param shape - the ground
 * @returns west, south, east, north
 */
function boxOf(shape: MultiPolygon): [number, number, number, number] {
  const box: [number, number, number, number] = [Infinity, Infinity, -Infinity, -Infinity]
  for (const polygon of shape) {
    for (const [x, y] of polygon[0] ?? []) {
      box[0] = Math.min(box[0], x)
      box[1] = Math.min(box[1], y)
      box[2] = Math.max(box[2], x)
      box[3] = Math.max(box[3], y)
    }
  }
  return box
}

/**
 * Each territory's ground, from its claims — a territory with two claims has them together.
 * @param document - the document to read
 * @param territory - the territory
 * @returns its shape; `null` when it encloses nothing
 * @throws when the geometry refuses a degenerate ring — the caller decides what that means
 */
export function territoryShape(document: YearDocument, territory: string): TerritoryShape | null {
  const parts = document.claims
    .filter((claim) => claim.territory === territory)
    .map((claim) => claimShape(document, claim))
    .filter((part) => part.length > 0)
  const [first, ...rest] = parts
  if (first === undefined) return null
  const shape = rest.length === 0 ? first : polygonClipping.union(first, ...rest)
  return { territory, shape, box: boxOf(shape) }
}

/**
 * Every suzerain above a territory, at any depth. A loop in the registry is walked once round, never forever.
 * @param document - the document whose registry is read
 * @param territory - the territory
 * @returns the ids of its suzerains
 */
export function suzerainsOf(document: YearDocument, territory: string): Set<string> {
  const above = new Set<string>()
  let next = document.territories.find((each) => each.id === territory)?.suzerain ?? null
  while (next !== null && !above.has(next)) {
    above.add(next)
    const id: string = next
    next = document.territories.find((each) => each.id === id)?.suzerain ?? null
  }
  return above
}

/**
 * Whether two territories' common ground is an overlap — hatched — and not a hierarchical tie: neither is the other's suzerain, at
 * any depth (`s02`, H-05a). **The one rule** the hatches are cut by ({@link overlapCandidates}) and a city in a disputed
 * zone is judged by (the Cartographer's `cityVerdicts`, CARTO-511), so the two cannot part.
 * @param above - each territory's suzerains at any depth ({@link suzerainsOf}), however the caller keeps them
 * @param a - one territory's id
 * @param b - the other's
 * @returns `true` when their common ground is an overlap
 */
export function isOverlapPair(
  above: (territory: string) => ReadonlySet<string>,
  a: string,
  b: string
): boolean {
  return !above(a).has(b) && !above(b).has(a)
}

/**
 * Whether two boxes share ground, edges included.
 * @param a - one box
 * @param b - the other
 * @returns `true` when they meet
 */
function boxesMeet(a: TerritoryShape['box'], b: TerritoryShape['box']): boolean {
  return a[0] <= b[2] && b[0] <= a[2] && a[1] <= b[3] && b[1] <= a[3]
}

/**
 * The pairs of territories worth intersecting: their boxes meet, and neither is the other's suzerain at any depth.
 * @param document - the document whose registry is read
 * @param shapes - every territory's shape
 * @returns the pairs, each in the order of `shapes`
 */
export function overlapCandidates(
  document: YearDocument,
  shapes: readonly TerritoryShape[]
): [TerritoryShape, TerritoryShape][] {
  const above = new Map(
    shapes.map((each) => [each.territory, suzerainsOf(document, each.territory)])
  )
  // Every shape's suzerains are in the map, read once for all the pairs; a territory not in it never is asked
  const suzerains = (territory: string): ReadonlySet<string> =>
    above.get(territory) ?? suzerainsOf(document, territory)
  const pairs: [TerritoryShape, TerritoryShape][] = []
  for (const [i, a] of shapes.entries()) {
    for (const b of shapes.slice(i + 1)) {
      if (!boxesMeet(a.box, b.box)) continue
      if (!isOverlapPair(suzerains, a.territory, b.territory)) continue
      pairs.push([a, b])
    }
  }
  return pairs
}

/**
 * The ground two territories share.
 * @param a - one territory's shape
 * @param b - the other's
 * @returns what they share; empty when they only touch or not at all
 * @throws when the geometry refuses one of them
 */
export function pairOverlap(a: TerritoryShape, b: TerritoryShape): MultiPolygon {
  return polygonClipping.intersection(a.shape, b.shape)
}

/**
 * The territories of two pieces together, each once, without a suzerain of another of them — its vassal, painted over
 * it, is the more specific (`s02`, H-05a).
 * @param document - the document whose registry is read
 * @param a - one piece's territories
 * @param b - the other's
 * @returns the territories covering where both lie
 */
function together(
  document: YearDocument,
  a: readonly string[],
  b: readonly string[]
): readonly string[] {
  const all = [...new Set([...a, ...b])]
  const above = new Set(all.flatMap((territory) => [...suzerainsOf(document, territory)]))
  return all.filter((territory) => !above.has(territory))
}

/**
 * Add one overlap to the pieces already cut, cutting again where it falls on them: where it meets a piece, the
 * ground gets the territories of both — three territories over one ground come out as one piece of three.
 * @param document - the document whose registry is read
 * @param pieces - the pieces so far, none sharing ground with another
 * @param next - the overlap to add
 * @returns the pieces with it, still none sharing ground
 * @throws when the geometry refuses a cut — the caller decides what that means
 */
export function addOverlap(
  document: YearDocument,
  pieces: readonly Overlap[],
  next: Overlap
): Overlap[] {
  const out: Overlap[] = []
  let rest = next.area
  for (const piece of pieces) {
    const both = rest.length === 0 ? [] : polygonClipping.intersection(piece.area, rest)
    if (both.length === 0) {
      out.push(piece)
      continue
    }
    const only = polygonClipping.difference(piece.area, rest)
    if (only.length > 0) out.push({ territories: piece.territories, area: only })
    out.push({ territories: together(document, piece.territories, next.territories), area: both })
    rest = polygonClipping.difference(rest, piece.area)
  }
  if (rest.length > 0) out.push({ territories: next.territories, area: rest })
  return out
}
