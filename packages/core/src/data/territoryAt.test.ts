import { describe, expect, it } from 'vitest'

import { homageLevels } from './homageLevels'
import { createTerritoryLocator } from './territoryAt'

import type { UvPoint } from './coastlineSource'
import type { TerritoryRegion } from './territoryAt'

/**
 * A rectangle's ring in grid coordinates.
 * @param u0 - its west edge
 * @param v0 - its north edge
 * @param u1 - its east edge
 * @param v1 - its south edge
 * @returns the ring
 */
function box(u0: number, v0: number, u1: number, v1: number): UvPoint[] {
  return [
    { u: u0, v: v0 },
    { u: u1, v: v0 },
    { u: u1, v: v1 },
    { u: u0, v: v1 },
  ]
}

// A square realm split down its middle: the kingdom's own domain to the west, a duchy owing it to the east, sharing the
// border u = 0.2; a county owing the duchy carved out of the duchy, as the Cartographer carves a vassal; and an island
// of the kingdom far to the south.
const TERRITORIES = [
  { id: 'kingdom', suzerain: null },
  { id: 'duchy', suzerain: 'kingdom' },
  { id: 'county', suzerain: 'duchy' },
]
const COUNTY = box(0.3, 0.05, 0.38, 0.15)
const REGIONS: TerritoryRegion[] = [
  { territoryId: 'kingdom', rings: [box(0, 0, 0.2, 0.4), box(0.1, 0.9, 0.12, 0.92)] },
  { territoryId: 'duchy', rings: [box(0.2, 0, 0.4, 0.4), [...COUNTY].reverse()] },
  { territoryId: 'county', rings: [COUNTY] },
  { rings: [box(0.9, 0.9, 1, 1)] },
]

/**
 * The locator of the fixture.
 * @returns it
 */
function locator(): ReturnType<typeof createTerritoryLocator> {
  return createTerritoryLocator({ regions: REGIONS, homage: homageLevels(TERRITORIES), aspect: 1 })
}

describe('createTerritoryLocator', () => {
  describe('happy path', () => {
    it('says the deepest territory drawn under a point', () => {
      expect(locator().deepestAt({ u: 0.35, v: 0.1 })).toBe('county')
      expect(locator().deepestAt({ u: 0.25, v: 0.3 })).toBe('duchy')
    })

    it('shows a vassal as its suzerain from afar, then as itself when the zoom reveals it', () => {
      const at = { u: 0.35, v: 0.1 }
      expect(locator().territoryAt(at, 0)).toBe('kingdom')
      expect(locator().territoryAt(at, 1)).toBe('duchy')
      expect(locator().territoryAt(at, 2)).toBe('county')
    })

    it('stands the banner of the whole realm across its inner border, not in its royal domain', () => {
      // From afar the realm is the domain and the duchy together, a square: its centre is on their shared border, where
      // either half alone would put it a quarter of the way in.
      const centre = locator().centreOf('kingdom', 0)
      expect(centre?.u).toBeCloseTo(0.2, 1)
      expect(Math.abs((centre?.u ?? 0) - 0.2)).toBeLessThan(0.03)
    })

    it('stands the banner in the largest part of a realm, never on its island', () => {
      const centre = locator().centreOf('kingdom', 1)
      expect(centre?.v).toBeLessThan(0.4)
    })
  })

  describe('edge cases', () => {
    it('says nothing over the sea', () => {
      expect(locator().deepestAt({ u: 0.6, v: 0.7 })).toBeNull()
      expect(locator().territoryAt({ u: 0.6, v: 0.7 }, 0)).toBeNull()
    })

    it('never points at a region with no territory', () => {
      expect(locator().deepestAt({ u: 0.95, v: 0.95 })).toBeNull()
    })

    it('has no centre for a territory no region shows as at that level', () => {
      expect(locator().centreOf('duchy', 0)).toBeNull()
    })

    it('measures the centre on the ground, not on the square grid', () => {
      // A grid twice as wide as tall: a square in grid units is a 2:1 rectangle on the ground, its centre unchanged.
      const wide = createTerritoryLocator({
        regions: [{ territoryId: 'kingdom', rings: [box(0, 0, 0.4, 0.4)] }],
        homage: homageLevels([{ id: 'kingdom', suzerain: null }]),
        aspect: 2,
      })
      const centre = wide.centreOf('kingdom', 0)
      expect(centre?.u).toBeCloseTo(0.2, 2)
      expect(centre?.v).toBeCloseTo(0.2, 2)
    })
  })
})
