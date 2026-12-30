// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'

import {
  SOVEREIGN_BAND_IRREGULARITY,
  SOVEREIGN_BAND_SHADE,
  SOVEREIGN_BAND_WAVE_KM,
  SOVEREIGN_BAND_WIDTH_KM,
  VASSAL_BAND_SHADE,
  VASSAL_BAND_WIDTH_KM,
  sovereignBandWidthKm,
  vassalBandShade,
} from '@europe-historical-atlas/core/data/vassalBand'
import { bandWave } from '@europe-historical-atlas/core/editor/tribeFeather'

import { HATCH_FRAGMENT_SHADER } from '../hatches/hatchShader'

import {
  BAND_FUNCTION_GLSL,
  BAND_SHADE_GLSL,
  BAND_VERTEX_GLSL,
  shaderBandShade,
} from './fillShader'

// ATLAS-398, ATLAS-603 and the dev's trials: the bands as the GPU computes them, held against core's rules.

/** A point of the frame, for the sovereigns' undulation. */
const AT = { u: 0.4, v: 0.3 }

/** A sovereign's band width at {@link AT}: the undulation read there, at most the band's width. */
const SOVEREIGN_WIDTH = sovereignBandWidthKm(bandWave(AT.u, AT.v, SOVEREIGN_BAND_WAVE_KM))

/**
 * One fragment.
 * @param levelKm - at each display level, level 0 first, its distance to the outline of the colour worn there
 * @param bandDepth - its depth of homage, `0` for a sovereign
 * @returns what the fragment reads
 */
function fragment(levelKm: readonly number[], bandDepth: number) {
  return { ...AT, levelKm, bandDepth }
}

/** Deep inside every outline: past every band. */
const DEEP = -100

describe('shaderBandShade', () => {
  describe('happy path', () => {
    it('agrees with core’s band for a vassal at its own level, on either side of the width', () => {
      for (const km of [0, -1, -VASSAL_BAND_WIDTH_KM, -VASSAL_BAND_WIDTH_KM - 0.01, -15])
        expect(shaderBandShade(fragment([DEEP, km], 1), 1)).toBe(
          vassalBandShade(km, VASSAL_BAND_WIDTH_KM)
        )
    })

    // The dev, 2026-11-09: from afar France is one block — its band on the realm's outline, nothing inside it.
    it('bands a realm from afar on its outline, never along a vassal’s inside it', () => {
      expect([
        shaderBandShade(fragment([DEEP, 0], 1), 0),
        shaderBandShade(fragment([0, DEEP], 1), 0),
      ]).toEqual([1, SOVEREIGN_BAND_SHADE])
    })

    // ATLAS-603, the dev, 2026-11-30: a German duchy wears the kingdom of Germany's colour at level 1, so its band runs
    // along the kingdom's outline against Bohemia — in a vassal's look — not along its own, nor nowhere.
    // Mutation: reading the own level's distance (levelKm at the territory's depth) leaves the duchy unbanded there.
    it('bands a vassal at level 1 along its kingdom’s group outline, in a vassal’s look', () => {
      const duchy = fragment([DEEP, -2, DEEP], 2)
      expect(shaderBandShade(duchy, 1)).toBe(vassalBandShade(-2, VASSAL_BAND_WIDTH_KM))
      expect(shaderBandShade(fragment([DEEP, 0, DEEP], 2), 1)).toBe(VASSAL_BAND_SHADE)
    })
  })

  describe('variants', () => {
    it('gives every band the sovereign look at level 0, whatever the depth', () => {
      for (const depth of [0, 1, 2, 5])
        expect([
          shaderBandShade(fragment([0, 0, 0], depth), 0),
          shaderBandShade(fragment([-SOVEREIGN_WIDTH - 0.1, 0, 0], depth), 0),
        ]).toEqual([SOVEREIGN_BAND_SHADE, 1])
    })

    it('bands a sovereign at every level in the sovereign look: its shade on its outline, plain past its width', () => {
      for (const detail of [0, 1, 2])
        expect([
          shaderBandShade(fragment([0, 0, 0], 0), detail),
          shaderBandShade(
            fragment([-SOVEREIGN_WIDTH - 0.1, -SOVEREIGN_WIDTH - 0.1, -50], 0),
            detail
          ),
        ]).toEqual([SOVEREIGN_BAND_SHADE, 1])
    })

    // Mutation: taking the band of the nearer level alone jumps at the half; taking the lower alone never moves.
    it('shades halfway between two levels as the mean of both levels’ shades', () => {
      expect(shaderBandShade(fragment([0, 0], 1), 0.5)).toBeCloseTo(
        (SOVEREIGN_BAND_SHADE + VASSAL_BAND_SHADE) / 2,
        9
      )
      expect(shaderBandShade(fragment([DEEP, 0, DEEP], 2), 1.5)).toBeCloseTo(
        (VASSAL_BAND_SHADE + 1) / 2,
        9
      )
    })

    // ATLAS-597: a gradient. Mutation: a plain band holds the shade up to the width.
    it('lightens the band inwards, half way back at half its width', () => {
      expect(shaderBandShade(fragment([DEEP, -VASSAL_BAND_WIDTH_KM / 2], 1), 1)).toBeCloseTo(
        (VASSAL_BAND_SHADE + 1) / 2,
        9
      )
      expect(shaderBandShade(fragment([-SOVEREIGN_WIDTH / 2], 0), 0)).toBeCloseTo(
        (SOVEREIGN_BAND_SHADE + 1) / 2,
        9
      )
    })
  })

  // L3: N/A — a formula over numbers, nothing to refuse.

  describe('unmanaged errors', () => {
    it('pins the GLSL to the core constants and the mirror’s choices, so the two cannot drift', () => {
      expect(BAND_VERTEX_GLSL.replace(/\s+/g, ' ')).toContain(
        'vBelowKm = kmAt(bandBelow); vAboveKm = kmAt(bandAbove); vBelowSovereign = bandBelow < 0.5 || bandDepth < 0.5 ? 1.0 : 0.0; vAboveSovereign = bandAbove < 0.5 || bandDepth < 0.5 ? 1.0 : 0.0; vBandMix = bandMix;'
      )
      expect(BAND_FUNCTION_GLSL).toContain(
        `float shade = mix(${VASSAL_BAND_SHADE.toFixed(3)}, ${SOVEREIGN_BAND_SHADE.toFixed(3)}, sovereign);`
      )
      expect(BAND_FUNCTION_GLSL).toContain(
        `float width = mix(${VASSAL_BAND_WIDTH_KM.toFixed(3)}, sovereignWidth, sovereign);`
      )
      expect(BAND_FUNCTION_GLSL).toContain('return mix(shade, 1.0, clamp(-km / width, 0.0, 1.0));')
      // The width's whole expression, built from the constants: a drift in the GLSL fails here, not only in the mirror.
      const shade = BAND_SHADE_GLSL.replace(/\s+/g, ' ')
      expect(shade).toContain(
        `float sovereignWidth = ${SOVEREIGN_BAND_WIDTH_KM.toFixed(3)} * (1.0 + ${SOVEREIGN_BAND_IRREGULARITY.toFixed(3)} * bandWave(vec2(vUv.x, 1.0 - vUv.y), ${SOVEREIGN_BAND_WAVE_KM.toFixed(1)})) / ${(1 + SOVEREIGN_BAND_IRREGULARITY).toFixed(3)};`
      )
      expect(shade).toContain(
        'float bandShade = mix( bandAt(vBelowKm, vBelowSovereign, sovereignWidth), bandAt(vAboveKm, vAboveSovereign, sovereignWidth), vBandMix );'
      )
      expect(HATCH_FRAGMENT_SHADER).toContain(
        'float bandAt(float km, float sovereign, float sovereignWidth)'
      )
      // A hatch's band goes with its painted stripes' tint, the two mixed with the bare relief by their cover once
      // (CORE-486): an empty stripe bares the relief, a partly covered one is never darker than its share.
      expect(HATCH_FRAGMENT_SHADER).toContain('* mix(1.0, bandShade, strength);')
      expect(HATCH_FRAGMENT_SHADER).toContain('vec3 tinted = mix(base, full, cover);')
    })
  })

  describe('edge cases', () => {
    it('keeps the outline itself, and a hair past it, in the band', () => {
      expect(shaderBandShade(fragment([DEEP, 0], 1), 1)).toBe(VASSAL_BAND_SHADE)
      expect(shaderBandShade(fragment([DEEP, 1e-4], 1), 1)).toBe(VASSAL_BAND_SHADE)
    })

    it('holds the deepest level’s band past the deepest level', () => {
      expect(shaderBandShade(fragment([DEEP, -2], 1), 5)).toBe(
        vassalBandShade(-2, VASSAL_BAND_WIDTH_KM)
      )
    })

    it('reads a detail below nought as level 0', () => {
      expect(shaderBandShade(fragment([0, DEEP], 1), -1)).toBe(SOVEREIGN_BAND_SHADE)
    })

    it('reads a single level at every detail, in the sovereign look', () => {
      for (const detail of [0, 1, 3])
        expect(shaderBandShade(fragment([0], 1), detail)).toBe(SOVEREIGN_BAND_SHADE)
    })
  })
})
