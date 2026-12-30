import { describe, expect, it } from 'vitest'

import {
  SOVEREIGN_BAND_WIDTH_KM,
  sovereignBandWidthKm,
} from '@europe-historical-atlas/core/data/vassalBand'

import { shaderBandShade } from '../fills/fillShader'

import { imageTileFragmentShader, tileBandShade } from './imageTileShader'

/** A year of three display levels. */
const LEVELS = 3

/**
 * The fills' band for the same fragment: the distances signed, negative inside, level 0 first.
 * @param levelKm - each level's distance, km, positive inside
 * @param bandDepth - its depth of homage, `0` for a sovereign
 * @param detail - the display level
 * @returns the fills' multiplier
 */
function fillsBand(levelKm: readonly number[], bandDepth: number, detail: number): number {
  return shaderBandShade({ levelKm: levelKm.map((km) => -km), bandDepth, u: 0.4, v: 0.3 }, detail)
}

// The tiles' band held against the fills' on the CPU (review QUAL-001, 2026-12-14): the fills' is held against core.
describe('tileBandShade', () => {
  describe('happy path', () => {
    it('gives a sovereign the fills’ band at its own level', () => {
      const at = { tier: 1, nearKm: 6, nextKm: 30, sovereign: true }
      expect(tileBandShade(at, 1, LEVELS)).toBeCloseTo(fillsBand([0, 6, 30], 0, 1), 6)
    })
  })

  describe('variants', () => {
    // Seen by the dev, 2026-12-14: a vassal given a vassal's band at level 0 — France and the Teutonic Order in patches.
    it('gives a vassal a sovereign’s band at level 0, where it wears its sovereign’s block', () => {
      const at = { tier: 0, nearKm: 15, nextKm: 4, sovereign: false }
      expect(tileBandShade(at, 0, LEVELS)).toBeCloseTo(fillsBand([15, 4, 4], 1, 0), 6)
    })

    it('gives a vassal its own band from level 1', () => {
      const at = { tier: 1, nearKm: 4, nextKm: 4, sovereign: false }
      expect(tileBandShade(at, 1, LEVELS)).toBeCloseTo(fillsBand([15, 4, 4], 1, 1), 6)
    })

    it('mixes the two levels’ bands as the zoom crosses between them', () => {
      const at = { tier: 0, nearKm: 15, nextKm: 4, sovereign: false }
      expect(tileBandShade(at, 0.4, LEVELS)).toBeCloseTo(fillsBand([15, 4, 4], 1, 0.4), 6)
    })
  })

  // L3: N/A — a pure function of numbers, nothing refused.
  // L4: N/A — no input it reads but numbers.

  describe('edge cases', () => {
    it('reads its tier’s own distance at both levels when the tile shown is another level’s', () => {
      const at = { tier: 0, nearKm: 3, nextKm: 30, sovereign: false }
      expect(tileBandShade(at, 1.5, LEVELS)).toBeCloseTo(fillsBand([3, 3, 3], 1, 1.5), 6)
    })

    // The tiles pass the sovereigns' width as a constant: were the wave revived, this falls and the shader must follow.
    it('relies on a sovereign’s band that does not undulate', () => {
      expect([sovereignBandWidthKm(-1), sovereignBandWidthKm(1)]).toEqual([
        SOVEREIGN_BAND_WIDTH_KM,
        SOVEREIGN_BAND_WIDTH_KM,
      ])
    })
  })
})

// The shader runs on the GPU only: these tests pin the text of its band, which the dev's eye judged on the map
// (2026-12-14) — the fills' rule, `fills/fillShader.shaderBandShade`, tested against core on the CPU.
describe('imageTileFragmentShader', () => {
  describe('happy path', () => {
    it('mixes the bands of the two levels the zoom stands between, as it mixes their tints', () => {
      const source = imageTileFragmentShader(3)
      expect(source).toContain('float bandShade = mix(')
      expect(source).toContain('d - below')
    })
  })

  describe('variants', () => {
    // Seen by the dev, 2026-12-14: at level 0 a vassal wears its sovereign's block — given a vassal's band there, the
    // ground of France and of the Teutonic Order came out in patches.
    it('gives every territory a sovereign’s band at level 0, its own beyond', () => {
      const source = imageTileFragmentShader(3)
      expect(source).toContain('below < 0.5 ? 1.0 : sovereign')
      expect(source).toContain('above < 0.5 ? 1.0 : sovereign')
    })

    it('reads the sovereign flag in the row after the levels’ tints', () => {
      expect(imageTileFragmentShader(4)).toContain('texelFetch(tints, ivec2(index, 4), 0).r')
    })
  })

  // L3: N/A — a text built from a count, nothing to refuse.
  // L4: N/A — no input but the count.

  describe('edge cases', () => {
    it('holds one level for a year without homage', () => {
      expect(imageTileFragmentShader(1)).toContain('clamp(detail, 0.0, 0.0)')
    })
  })
})
