/**
 * Which territory the reader points at, and where its banner stands (ATLAS-611). The dev, 2026-12-01: the territory
 * hovered is **the deepest the zoom shows** — a vassal once its colour is revealed, its suzerain before — and its
 * banner stands **at the centre of the surface it covers, or at the centre of its largest part**.
 *
 * Read on the year's regions, in the map's grid coordinates, with the year's homage: the territory drawn under the point
 * is the deepest of those whose rings hold it, and at a display level it shows as its ancestor at that depth
 * (`homageLevels.ancestorAt`) — the very territory whose colour the fills paint there. Its territory at that level is the
 * union of every region showing as it; the centre is that union's point farthest from its edges
 * (`geo/poleOfInaccessibility`), the borders it shares inside itself left out — so the royal domain does not pull the
 * banner of France aside — and in a realm of many parts it lands in the widest.
 */

import { indexRings, pointInIndexedRings } from '../geo/pointInRing'
import { poleOfInaccessibility } from '../geo/poleOfInaccessibility'
import { squaredDistanceToSegment } from '../geo/segmentDistance'

import type { UvPoint } from './coastlineSource'
import type { HomageLevels } from './homageLevels'
import type { RingIndex } from '../geo/pointInRing'

/** A region as the locator reads it: the territory it was adapted from and its rings, even-odd. */
export interface TerritoryRegion {
  /** The territory's id; a region built by hand without one (a test, a bench) is never pointed at. */
  readonly territoryId?: string
  /** Every ring, outer and holes alike, in grid coordinates. */
  readonly rings: readonly (readonly UvPoint[])[]
}

/** What the locator reads. */
export interface TerritoryLocatorDeps {
  /** The year's regions. */
  readonly regions: readonly TerritoryRegion[]
  /** The year's homage: a territory's chain, and its ancestor at a depth. */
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
   * The territory drawn under a point: the deepest of those whose rings hold it.
   * @param point - the point, in grid coordinates
   * @returns its id, or `null` over the sea or land no territory holds
   */
  deepestAt: (point: UvPoint) => string | null
  /**
   * The territory a point shows at a display level: the territory drawn there, as its ancestor at that depth.
   * @param point - the point, in grid coordinates
   * @param level - the display level, `0` and up
   * @returns the territory's id, or `null` where none is drawn
   */
  territoryAt: (point: UvPoint, level: number) => string | null
  /**
   * Where a territory's banner stands: the point of its surface at a level farthest from its edges — computed once
   * per territory and level, then kept.
   * @param id - the territory's id
   * @param level - the display level it is shown at
   * @returns the point, or `null` when no region shows as it at that level
   */
  centreOf: (id: string, level: number) => UvPoint | null
}

/** The precision a centre is sought to, in `v` units: a five-hundredth of the map's height, a few kilometres. */
const DEFAULT_PRECISION = 0.002

/** One region, indexed for the point test. */
interface IndexedRegion {
  /** Its territory. */
  readonly territoryId: string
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
 * Build the locator of a year's territories.
 * @param deps - the regions, the homage, the grid's proportions
 * @returns the locator
 */
export function createTerritoryLocator(deps: TerritoryLocatorDeps): TerritoryLocator {
  const { homage, aspect } = deps
  const precision = deps.precision ?? DEFAULT_PRECISION
  const regions: IndexedRegion[] = deps.regions.flatMap(({ territoryId, rings }) => {
    if (territoryId === undefined) return []
    const ground = rings.map((ring) => ring.map(({ u, v }): [number, number] => [u * aspect, v]))
    return [{ territoryId, rings: ground, index: indexRings(ground) }]
  })
  const centres = new Map<string, UvPoint | null>()

  const deepestAt = ({ u, v }: UvPoint): string | null => {
    const at: [number, number] = [u * aspect, v]
    let deepest: string | null = null
    let depth = -1
    for (const region of regions) {
      if (!pointInIndexedRings(at, region.index)) continue
      const chain = homage.chainOf(region.territoryId).length
      if (chain > depth) {
        deepest = region.territoryId
        depth = chain
      }
    }
    return deepest
  }

  const territoryAt = (point: UvPoint, level: number): string | null => {
    const territory = deepestAt(point)
    return territory === null ? null : homage.ancestorAt(territory, level)
  }

  const centreOf = (id: string, level: number): UvPoint | null => {
    const key = `${id}@${String(level)}`
    const known = centres.get(key)
    if (known !== undefined) return known
    const members = regions.filter((region) => homage.ancestorAt(region.territoryId, level) === id)
    const centre = members.length === 0 ? null : poleOf(members, precision)
    centres.set(key, centre === null ? null : { u: centre[0] / aspect, v: centre[1] })
    return centres.get(key) ?? null
  }

  return { deepestAt: deepestAt, territoryAt, centreOf }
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
        let nearest2 = Infinity
        for (const edge of outer)
          nearest2 = Math.min(
            nearest2,
            squaredDistanceToSegment(x, y, [edge[0], edge[1], edge[2], edge[3]])
          )
        const nearest = Math.sqrt(nearest2)
        const inside = members.some(({ index }) => pointInIndexedRings([x, y], index))
        return inside ? nearest : -nearest
      },
    },
    precision
  )
}
