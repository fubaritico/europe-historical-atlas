import { describe, expect, it } from 'vitest'

import { homageLevels } from './homageLevels'
import {
  SOVEREIGN_BAND_WIDTH_KM,
  VASSAL_BAND_REACH_KM,
  VASSAL_BAND_SHADE,
  VASSAL_BAND_WIDTH_KM,
  bandedVassalIds,
  isBandedVassal,
  regionBandDepths,
  sovereignBandWidthKm,
  vassalBandShade,
} from './vassalBand'

/** A small registry: a crown, its vassal, its sub-vassal, a vassal tribe and an independent realm. */
const TERRITORIES = [
  { id: 'crown', suzerain: null, rank: 'kingdom' },
  { id: 'duchy', suzerain: 'crown', rank: 'duchy' },
  { id: 'county', suzerain: 'duchy', rank: 'county' },
  { id: 'people', suzerain: 'crown', rank: 'tribe' },
  { id: 'realm', suzerain: null, rank: 'kingdom' },
]

describe('vassalBand', () => {
  describe('happy path', () => {
    // ATLAS-597: a gradient. Mutation: a plain band (the shade up to the width) fails the half-way point.
    it('is darkest on the outline, half way back at half the width, and plain from the width on', () => {
      expect(vassalBandShade(0, 10)).toBe(VASSAL_BAND_SHADE)
      expect(vassalBandShade(-5, 10)).toBeCloseTo((VASSAL_BAND_SHADE + 1) / 2, 12)
      expect(vassalBandShade(-10, 10)).toBe(1)
      expect(vassalBandShade(-25, 10)).toBe(1)
    })

    it('bands a vassal and not a sovereign', () => {
      expect(isBandedVassal({ suzerain: 'crown', rank: 'duchy' })).toBe(true)
      expect(isBandedVassal({ suzerain: null, rank: 'kingdom' })).toBe(false)
    })

    it('gives each region its territory’s depth when banded, nought otherwise', () => {
      const regions = [
        { territoryId: 'crown' },
        { territoryId: 'duchy' },
        { territoryId: 'county' },
      ]
      expect(
        regionBandDepths(regions, bandedVassalIds(TERRITORIES), homageLevels(TERRITORIES))
      ).toEqual([0, 1, 2])
    })
  })

  describe('variants', () => {
    it('lists every vassal of a registry but the tribe', () => {
      expect([...bandedVassalIds(TERRITORIES)].sort()).toEqual(['county', 'duchy'])
    })

    // The distance reaches past the band, or nothing reads deeper. Held against the tribes' band in its own suite.
    it('is under the reach the distance is computed to', () => {
      expect(VASSAL_BAND_WIDTH_KM).toBeGreaterThan(0)
      expect(VASSAL_BAND_WIDTH_KM).toBeLessThan(VASSAL_BAND_REACH_KM)
    })
  })

  describe('managed errors', () => {
    // Mutation: a tribe read as a vassal (the suzerain alone) bands the people.
    it('leaves a vassal that is a tribe to the tribe’s look', () => {
      expect(isBandedVassal({ suzerain: 'crown', rank: 'tribe' })).toBe(false)
    })

    it('gives a region that names no territory no band', () => {
      expect(
        regionBandDepths([{}], bandedVassalIds(TERRITORIES), homageLevels(TERRITORIES))
      ).toEqual([0])
    })
  })

  describe('unmanaged errors', () => {
    it('keeps a NaN distance or width NaN, never a plausible share', () => {
      expect(vassalBandShade(Number.NaN, 10)).toBeNaN()
      expect(vassalBandShade(-4, Number.NaN)).toBeNaN()
    })

    it('throws for a banded territory the homage does not hold — a defect, never depth nought', () => {
      expect(() =>
        regionBandDepths([{ territoryId: 'ghost' }], new Set(['ghost']), homageLevels(TERRITORIES))
      ).toThrow(/names no territory/)
    })
  })

  describe('edge cases', () => {
    // Mutation: a cut at the outline, as the tribes' band has (`>= 0 → 0`), would empty a fill's edge vertices.
    it('keeps the band on the outline and a hair past it — a fill’s own edge stops the colour', () => {
      expect(vassalBandShade(0, 10)).toBe(VASSAL_BAND_SHADE)
      expect(vassalBandShade(1e-6, 10)).toBe(VASSAL_BAND_SHADE)
    })

    it('reaches the plain colour at the width, not before', () => {
      expect(vassalBandShade(-9.99, 10)).toBeLessThan(1)
      expect(vassalBandShade(-10, 10)).toBe(1)
    })

    it('never lightens the colour, nor darkens it past the shade', () => {
      for (const km of [5, 0, -1, -3, -7, -10, -40]) {
        const shade = vassalBandShade(km, 10)
        expect(shade >= VASSAL_BAND_SHADE && shade <= 1).toBe(true)
      }
    })

    it('leaves only the outline shaded for a width of nought', () => {
      expect(vassalBandShade(0, 0)).toBe(VASSAL_BAND_SHADE)
      expect(vassalBandShade(-0.001, 0)).toBe(1)
    })
  })
})

// ATLAS-597, the dev, 2026-11-29: the sovereigns' band is regular — it undulated as the tribes' since 2026-11-09.
describe('sovereignBandWidthKm', () => {
  it('is the band’s width whatever the wave reads', () => {
    for (const wave of [-1, -0.5, 0, 0.5, 1])
      expect(sovereignBandWidthKm(wave)).toBe(SOVEREIGN_BAND_WIDTH_KM)
  })
})
