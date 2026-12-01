/**
 * Which territory the reader points at, and where its banner stands (ATLAS-611). The dev, 2026-12-01: the territory
 * hovered is **the deepest the zoom shows** — a vassal once its colour is revealed, its suzerain before — and its
 * banner stands **at the centre of the surface it covers, or at the centre of its largest part**.
 *
 * Read on the year's regions, in the map's grid coordinates, with the year's homage: the polity drawn under the point
 * is the deepest of those whose rings hold it, and at a display level it shows as its ancestor at that depth
 * (`homageLevels.ancestorAt`) — the very polity whose colour the fills paint there. Its territory at that level is the
 * union of every region showing as it; the centre is that union's point farthest from its edges
 * (`geo/poleOfInaccessibility`), the borders it shares inside itself left out — so the royal domain does not pull the
 * banner of France aside — and in a realm of many parts it lands in the widest.
 */

import { indexRings, pointInIndexedRings } from '../geo/pointInRing'
import { poleOfInaccessibility } from '../geo/poleOfInaccessibility'

import type { UvPoint } from './coastlineSource'
import type { HomageLevels } from './homageLevels'
import type { RingIndex } from '../geo/pointInRing'

/** A region as the locator reads it: the polity it was adapted from and its rings, even-odd. */
export interface TerritoryRegion {
  /** The polity's id; a region built by hand without one (a test, a bench) is never pointed at. */
  readonly polityId?: string
  /** Every ring, outer and holes alike, in grid coordinates. */
  readonly rings: readonly (readonly UvPoint[])[]
}

/** What the locator reads. */
export interface TerritoryLocatorDeps {
  /** The year's regions. */
  readonly regions: readonly TerritoryRegion[]
  /** The year's homage: a polity's chain, and its ancestor at a depth. */
  readonly homage: Pick<HomageLevels, 'chainOf' | 'ancestorAt'>
  /**
   * The grid's width over its height: a step in `u` is this many steps in `v` on the ground, so distances are
   * measured on the map and not on the square grid.
   */
  readonly aspect: number
  /** How close to the true centre is enough, in `v` units. */
  readonly precision?: number
}

/** The territories of a year, asked by point. */
export interface TerritoryLocator {
  /**
   * The polity drawn under a point: the deepest of those whose rings hold it.
   * @param point - the point, in grid coordinates
   * @returns its id, or `null` over the sea or land no polity holds
   */
  polityAt: (point: UvPoint) => string | null
  /**
   * The territory a point shows at a display level: the polity drawn there, as its ancestor at that depth.
   * @param point - the point, in grid coordinates
   * @param level - the display level, `0` and up
   * @returns the territory's polity id, or `null` where none is drawn
   */
  territoryAt: (point: UvPoint, level: number) => string | null
  /**
   * Where a territory's banner stands: the point of its surface at a level farthest from its edges — computed once
   * per territory and level, then kept.
   * @param id - the territory's polity id
   * @param level - the display level it is shown at
   * @returns the point, or `null` when no region shows as it at that level
   */
  centreOf: (id: string, level: number) => UvPoint | null
}

/** The precision a centre is sought to, in `v` units: a five-hundredth of the map's height, a few kilometres. */
const DEFAULT_PRECISION = 0.002

/** One region, indexed for the point test. */
interface IndexedRegion {
  /** Its polity. */
  readonly polityId: string
  /** Its rings, as `[x, y]` on the ground's proportions. */
  readonly rings: readonly (readonly [number, number][])[]
  /** Its rings indexed. */
  readonly index: RingIndex
}

/**
 * An edge's key, its two ends in either order — so the same border walked by two neighbours is one key.
 * @param a - one end
 * @param b - the other
 * @returns the key
 */
function edgeKey(a: readonly [number, number], b: readonly [number, number]): string {
  const [first, second] = a[0] < b[0] || (a[0] === b[0] && a[1] <= b[1]) ? [a, b] : [b, a]
  return `${String(first[0])},${String(first[1])},${String(second[0])},${String(second[1])}`
}

/**
 * The distance from a point to a segment.
 * @param x - the point's first coordinate
 * @param y - its second
 * @param edge - the segment, `[ax, ay, bx, by]`
 * @returns the distance
 */
function distanceToEdge(
  x: number,
  y: number,
  edge: readonly [number, number, number, number]
): number {
  const [ax, ay, bx, by] = edge
  const dx = bx - ax
  const dy = by - ay
  const length = dx * dx + dy * dy
  const along =
    length === 0 ? 0 : Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / length))
  return Math.hypot(x - (ax + along * dx), y - (ay + along * dy))
}

/**
 * Build the locator of a year's territories.
 * @param deps - the regions, the homage, the grid's proportions
 * @returns the locator
 */
export function createTerritoryLocator(deps: TerritoryLocatorDeps): TerritoryLocator {
  const { homage, aspect } = deps
  const precision = deps.precision ?? DEFAULT_PRECISION
  const regions: IndexedRegion[] = deps.regions.flatMap(({ polityId, rings }) => {
    if (polityId === undefined) return []
    const ground = rings.map((ring) => ring.map(({ u, v }): [number, number] => [u * aspect, v]))
    return [{ polityId, rings: ground, index: indexRings(ground) }]
  })
  const centres = new Map<string, UvPoint | null>()

  const polityAt = ({ u, v }: UvPoint): string | null => {
    const at: [number, number] = [u * aspect, v]
    let deepest: string | null = null
    let depth = -1
    for (const region of regions) {
      if (!pointInIndexedRings(at, region.index)) continue
      const chain = homage.chainOf(region.polityId).length
      if (chain > depth) {
        deepest = region.polityId
        depth = chain
      }
    }
    return deepest
  }

  const territoryAt = (point: UvPoint, level: number): string | null => {
    const polity = polityAt(point)
    return polity === null ? null : homage.ancestorAt(polity, level)
  }

  const centreOf = (id: string, level: number): UvPoint | null => {
    const key = `${id}@${String(level)}`
    const known = centres.get(key)
    if (known !== undefined) return known
    const members = regions.filter((region) => homage.ancestorAt(region.polityId, level) === id)
    const centre = members.length === 0 ? null : poleOf(members, precision)
    centres.set(key, centre === null ? null : { u: centre[0] / aspect, v: centre[1] })
    return centres.get(key) ?? null
  }

  return { polityAt, territoryAt, centreOf }
}

/**
 * The point of a union of regions farthest from its outer edges.
 * @param members - the regions the territory is made of
 * @param precision - how close is enough
 * @returns the point, on the ground's proportions
 */
function poleOf(members: readonly IndexedRegion[], precision: number): [number, number] {
  // 1. Every edge of the members, counted: one walked twice is a border between two of them, inside the territory.
  const counts = new Map<string, number>()
  const all: [number, number, number, number, string][] = []
  const bounds: [number, number, number, number] = [Infinity, Infinity, -Infinity, -Infinity]
  for (const { rings } of members) {
    for (const ring of rings) {
      for (let i = 0, j = ring.length - 1; i < ring.length; j = i, i += 1) {
        const a = ring[j]
        const b = ring[i]
        if (a === undefined || b === undefined || (a[0] === b[0] && a[1] === b[1])) continue
        const key = edgeKey(a, b)
        counts.set(key, (counts.get(key) ?? 0) + 1)
        all.push([a[0], a[1], b[0], b[1], key])
        bounds[0] = Math.min(bounds[0], b[0])
        bounds[1] = Math.min(bounds[1], b[1])
        bounds[2] = Math.max(bounds[2], b[0])
        bounds[3] = Math.max(bounds[3], b[1])
      }
    }
  }
  const outer = all.filter(([, , , , key]) => counts.get(key) === 1)

  // 2. The union's signed distance: inside any member, measured to the outer edges only.
  return poleOfInaccessibility(
    {
      bounds,
      signedDistance: (x, y) => {
        let nearest = Infinity
        for (const edge of outer)
          nearest = Math.min(nearest, distanceToEdge(x, y, [edge[0], edge[1], edge[2], edge[3]]))
        const inside = members.some(({ index }) => pointInIndexedRings([x, y], index))
        return inside ? nearest : -nearest
      },
    },
    precision
  )
}
