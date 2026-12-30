/**
 * An authored year as the atlas's general map shows it: every territory that is not shown **folded** into its first
 * suzerain shown (CARTO-588, `files/plans/atlas/vassal-lod.md`, the dev's rule of 2026-11-28).
 *
 * **A copy, never the year**: the files keep every territory and every outline, the fold is what one map draws of them —
 * *« hiding is a choice of display, never a loss of data »* — so the focus mode on a realm will read the whole year.
 *
 * **What folding does**, so that everything downstream — fills, borders, bands, names, the levels of the zoom — reads a
 * year already folded and changes by no line:
 *
 * - **its ground goes to the receiver**: the folded territory's closed outlines join the receiver's, and **the edges two of
 *   them share are removed** — no hole and no border between them. A vassal is drawn as a neighbour of its suzerain,
 *   on the same anchors (measured on 1100 and 1200, 2026-11-28: 317 vassals, 1 overlapping), so the shared edge is
 *   found by its two anchor indices: exact, and no polygon is clipped. Where two outlines do not share their anchors,
 *   nothing is removed — both are kept as drawn, and the even-odd fill shows what the author drew;
 * - **it leaves the registry**, and **its vassals move one rank up**: a territory shown under a folded one owes the
 *   receiver, so the levels of detail are counted on what is shown;
 * - **a border dressed by naming it** (`borders.pairs`) is the receiver's from then on; one that would part the
 *   receiver from itself, or repeat a pair the author dressed already, is dropped;
 * - **its open outlines are not drawn**: an outline left open is a line, and a line of a territory not shown is not shown.
 */

import { atlasDisplay } from './atlasDisplay'
import { isRingOpen } from './outlines'

import type { AuthoredYear, PairBorder, YearClaim, YearTerritory } from './yearFormat'

/**
 * The key of an edge, the same whichever way a ring walks it.
 * @param a - one end's anchor index
 * @param b - the other end's
 * @returns `low:high`
 */
function edgeKey(a: number, b: number): string {
  return a < b ? `${String(a)}:${String(b)}` : `${String(b)}:${String(a)}`
}

/**
 * The edges of a closed ring, its closing one included, a point repeated in a row skipped.
 * @param ring - the anchor indices, in order
 * @returns each edge as its two ends
 */
function edgesOf(ring: readonly number[]): [number, number][] {
  const edges: [number, number][] = []
  for (let at = 0; at < ring.length; at += 1) {
    const a = ring[at]
    const b = ring[(at + 1) % ring.length]
    if (a === undefined || b === undefined || a === b) continue
    edges.push([a, b])
  }
  return edges
}

/** The edges left, and which of them meet at each anchor. */
interface EdgeSoup {
  /** The edges, each once. */
  readonly edges: readonly (readonly [number, number])[]
  /** For each anchor, the positions in {@link edges} of the edges that end there. */
  readonly around: ReadonlyMap<number, readonly number[]>
}

/**
 * File the edges by the anchors they end at.
 * @param edges - the edges left, each once
 * @returns the edges and their index by anchor
 */
function soupOf(edges: readonly (readonly [number, number])[]): EdgeSoup {
  const around = new Map<number, number[]>()
  for (const [at, [a, b]] of edges.entries()) {
    for (const vertex of [a, b]) {
      const list = around.get(vertex)
      if (list) list.push(at)
      else around.set(vertex, [at])
    }
  }
  return { edges, around }
}

/**
 * Take one edge not yet walked away from an anchor.
 * @param vertex - the anchor stood on
 * @param soup - the edges left
 * @param used - the edges walked already, the one taken added
 * @returns the anchor at its other end, or `null` when every edge here is walked
 */
function stepFrom(vertex: number, soup: EdgeSoup, used: Set<number>): number | null {
  const next = soup.around.get(vertex)?.find((at) => !used.has(at))
  const edge = next === undefined ? undefined : soup.edges[next]
  if (next === undefined || edge === undefined) return null
  used.add(next)
  return edge[0] === vertex ? edge[1] : edge[0]
}

/**
 * Walk from an anchor until no edge is left there, closing a ring each time the walk meets a point it passed.
 * @param start - the anchor to walk from
 * @param soup - the edges left
 * @param used - the edges walked already, mutated
 * @returns the rings closed on the way
 */
function walkRings(start: number, soup: EdgeSoup, used: Set<number>): number[][] {
  const rings: number[][] = []
  const path = [start]
  const placeOf = new Map<number, number>([[start, 0]])
  let vertex: number | null = stepFrom(start, soup, used)
  while (vertex !== null) {
    const seenAt = placeOf.get(vertex)
    if (seenAt === undefined) {
      placeOf.set(vertex, path.length)
      path.push(vertex)
    } else {
      const loop = path.splice(seenAt + 1)
      for (const left of loop) placeOf.delete(left)
      rings.push([vertex, ...loop])
    }
    vertex = stepFrom(vertex, soup, used)
  }
  return rings
}

/**
 * Walk the edges left into closed rings. Every anchor keeps an even number of edges — each ring brought two, each
 * removal took two — so a walk always comes back; where it passes a point twice the loop is cut off as its own ring,
 * which the even-odd fill reads as the same ground.
 * @param edges - the edges left, each once
 * @returns the rings they close
 */
function closeRings(edges: readonly (readonly [number, number])[]): number[][] {
  const soup = soupOf(edges)
  const used = new Set<number>()
  const rings: number[][] = []
  for (const [at, [start]] of edges.entries())
    if (!used.has(at)) rings.push(...walkRings(start, soup, used))
  return rings
}

/**
 * Several closed rings as one ground: the edges an even number of them walk are removed, the rings that lose none are
 * kept as they were, the others are closed again from what is left of them.
 * @param rings - the closed rings of the receiver and of everything folded into it
 * @returns the rings of the ground they cover together, by the even-odd rule
 */
export function mergeSharedEdges(rings: readonly (readonly number[])[]): number[][] {
  const walked = new Map<string, number>()
  for (const ring of rings)
    for (const [a, b] of edgesOf(ring)) {
      const key = edgeKey(a, b)
      walked.set(key, (walked.get(key) ?? 0) + 1)
    }

  const kept: number[][] = []
  const left = new Map<string, [number, number]>()
  for (const ring of rings) {
    const edges = edgesOf(ring)
    if (edges.every(([a, b]) => walked.get(edgeKey(a, b)) === 1)) {
      kept.push([...ring])
      continue
    }
    for (const edge of edges) {
      const key = edgeKey(edge[0], edge[1])
      // Walked an odd number of times, an edge still bounds the ground: once is enough.
      if ((walked.get(key) ?? 0) % 2 === 1) left.set(key, edge)
    }
  }
  return [...kept, ...closeRings([...left.values()])]
}

/**
 * A claim's rings apart: the closed ones, which hold ground, and the ones the author left open.
 * @param claim - the claim, or none
 * @returns its closed rings and its open ones, each in the claim's order
 */
function ringsApart(claim: YearClaim | undefined): { closed: number[][]; open: number[][] } {
  const closed: number[][] = []
  const open: number[][] = []
  if (claim === undefined) return { closed, open }
  for (const [at, ring] of claim.rings.entries()) (isRingOpen(claim, at) ? open : closed).push(ring)
  return { closed, open }
}

/**
 * The claim of a receiver once the folded territories' ground has joined its own.
 * @param territory - the receiver
 * @param own - its own claim, when it holds one
 * @param folded - the claims folded into it
 * @returns its claim on the general map: the merged ground first, then its own open outlines
 */
function receiverClaim(
  territory: string,
  own: YearClaim | undefined,
  folded: readonly YearClaim[]
): YearClaim {
  const mine = ringsApart(own)
  const ground = mergeSharedEdges([
    ...mine.closed,
    ...folded.flatMap((claim) => ringsApart(claim).closed),
  ])
  const rings = [...ground, ...mine.open]
  return mine.open.length === 0
    ? { territory, rings }
    : { territory, rings, open: mine.open.map((_, at) => ground.length + at) }
}

/**
 * The dressed pairs once each side is read as the territory shown in its place.
 * @param pairs - the year's dressed pairs
 * @param receiverOf - the territory shown in the place of each
 * @returns the pairs between territories shown: none parting a territory from itself, none twice
 */
function foldPairs(pairs: readonly PairBorder[], receiverOf: (id: string) => string): PairBorder[] {
  // The pairs the author dressed between two territories shown come first, so one of them wins over a folded one's.
  const unmoved = (pair: PairBorder): boolean =>
    receiverOf(pair.between[0]) === pair.between[0] &&
    receiverOf(pair.between[1]) === pair.between[1]
  const seen = new Set<string>()
  const out: PairBorder[] = []
  for (const pair of [...pairs.filter(unmoved), ...pairs.filter((pair) => !unmoved(pair))]) {
    const a = receiverOf(pair.between[0])
    const b = receiverOf(pair.between[1])
    if (a === b) continue
    const key = a < b ? `${a}|${b}` : `${b}|${a}`
    if (seen.has(key)) continue
    seen.add(key)
    out.push(unmoved(pair) ? pair : { ...pair, between: [a, b] })
  }
  return out
}

/**
 * Fold an authored year for the general map.
 * @param year - the year whole, already cross-checked (`assembleAuthoredYear`)
 * @returns the year as the general map shows it — **the same object when nothing is folded**, a copy sharing the
 *   anchors otherwise; the year given is never changed
 */
export function foldForAtlas(year: AuthoredYear): AuthoredYear {
  const display = atlasDisplay(year.registry.territories)
  const folded = new Set(
    year.registry.territories
      .filter((territory) => !display.isShown(territory.id))
      .map(({ id }) => id)
  )
  if (folded.size === 0) return year

  const territories: YearTerritory[] = year.registry.territories
    .filter((territory) => !folded.has(territory.id))
    .map((territory) =>
      territory.suzerain !== null && folded.has(territory.suzerain)
        ? { ...territory, suzerain: display.receiverOf(territory.suzerain) }
        : territory
    )

  const claimOf = new Map(year.territories.claims.map((claim) => [claim.territory, claim]))
  const into = new Map<string, YearClaim[]>()
  for (const claim of year.territories.claims) {
    if (!folded.has(claim.territory)) continue
    const receiver = display.receiverOf(claim.territory)
    const list = into.get(receiver)
    if (list) list.push(claim)
    else into.set(receiver, [claim])
  }

  const claims: YearClaim[] = []
  for (const claim of year.territories.claims) {
    if (folded.has(claim.territory)) continue
    const received = into.get(claim.territory)
    claims.push(received === undefined ? claim : receiverClaim(claim.territory, claim, received))
  }
  // A receiver the author drew nothing for holds what was folded into it.
  for (const [receiver, received] of into)
    if (!claimOf.has(receiver)) claims.push(receiverClaim(receiver, undefined, received))

  return {
    year: year.year,
    registry: { ...year.registry, territories },
    territories: { ...year.territories, claims },
    borders: { ...year.borders, pairs: foldPairs(year.borders.pairs, display.receiverOf) },
  }
}
