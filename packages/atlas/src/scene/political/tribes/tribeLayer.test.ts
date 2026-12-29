// @vitest-environment jsdom
import { DataTexture } from 'three'
import { describe, expect, it, vi } from 'vitest'

import { bandWave } from '@europe-historical-atlas/core/editor/tribeFeather'

import { MODE_INDEX } from '../tintOnRelief'

import { PATCH, options, uniform } from './testing/tribeFixtures'
import { TRIBE_RENDER_ORDER, createTribeLayer } from './tribeLayer'
import {
  BAND_WAVE_GLSL,
  TRIBE_FRAGMENT_SHADER,
  TRIBE_OPACITY_GLSL,
  TRIBE_SHOWN_GLSL,
  TRIBE_VERTEX_SHADER,
} from './tribeShader'

const reference = (u: number, v: number, wave: number): number => {
  const k = (2 * Math.PI) / wave
  const [x, y] = [u * 8000, v * 8000]
  return (
    (Math.sin(k * (0.83 * x + 0.56 * y) + 1.3) +
      Math.sin(1.37 * k * (-0.41 * x + 0.91 * y) + 4.1) +
      Math.sin(0.71 * k * (0.97 * x - 0.24 * y) + 2.7)) /
    3
  )
}

/**
 * The varyings a shader stage declares, by name.
 * @param source - the stage's GLSL
 * @returns the names, sorted
 */
const varyings = (source: string): string[] =>
  [...source.matchAll(/varying\s+\w+\s+(\w+);/g)].map(([, name]) => name ?? '').sort()

describe('createTribeLayer', () => {
  describe('happy path', () => {
    it('blends over what is drawn, after the fills, without writing depth', () => {
      const layer = createTribeLayer(options())
      expect(layer.object.material.transparent).toBe(true)
      expect(layer.object.material.depthWrite).toBe(false)
      expect(layer.object.renderOrder).toBe(TRIBE_RENDER_ORDER)
      layer.dispose()
    })

    it('starts from the feather it is given: inset at 15 km is a shift of zero', () => {
      const layer = createTribeLayer(options())
      expect(uniform(layer, 'featherWidth')).toBe(15)
      expect(uniform(layer, 'featherShift')).toBe(0)
    })
  })

  describe('variants', () => {
    it('moves the fade outside the outline with no rebuild', () => {
      const layer = createTribeLayer(options())
      const geometry = layer.object.geometry
      layer.setFeather({ mode: 'outset', widthKm: 25 })
      expect(uniform(layer, 'featherWidth')).toBe(25)
      expect(uniform(layer, 'featherShift')).toBe(25)
      expect(layer.object.geometry).toBe(geometry)
    })

    it('retunes the blend and the strength as the fills are retuned', () => {
      const layer = createTribeLayer(options())
      layer.setLook('multiply', 0.5)
      expect(uniform(layer, 'mode')).toBe(MODE_INDEX.multiply)
      expect(uniform(layer, 'strength')).toBe(0.5)
    })

    it('composites onto a freshly baked terrain', () => {
      const layer = createTribeLayer(options())
      const baked = new DataTexture(new Uint8Array(16), 2, 2)
      layer.setMap(baked)
      expect(uniform(layer, 'map')).toBe(baked)
    })

    // The dev, 2026-11-02: the band's three uniforms, written at the making and again on each change.
    it('writes the band, its irregularity and its wavelength, then a change of them', () => {
      const layer = createTribeLayer(
        options({
          feather: { mode: 'band', widthKm: 30, innerKm: 3, irregularity: 0.5, waveKm: 200 },
        })
      )
      expect(uniform(layer, 'featherInner')).toBe(3)
      expect([
        uniform(layer, 'featherBand'),
        uniform(layer, 'featherIrregularity'),
        uniform(layer, 'featherWave'),
      ]).toEqual([1, 0.5, 200])
      layer.setFeather({ mode: 'inset', widthKm: 30, innerKm: 7, irregularity: 0.25, waveKm: 90 })
      expect(uniform(layer, 'featherInner')).toBe(7)
      expect([
        uniform(layer, 'featherBand'),
        uniform(layer, 'featherIrregularity'),
        uniform(layer, 'featherWave'),
      ]).toEqual([0, 0.25, 90])
    })

    // Missing, a WebGL attribute reads nought: the ground of a people and its vassals would never leave close up.
    it('hands the shader the levels a ground is drawn from and until', () => {
      const layer = createTribeLayer(
        options({ patches: [{ ...PATCH, shownFrom: 1, shownUntil: 2 }] })
      )
      const levels = (name: string): number[] => [
        ...new Set(layer.object.geometry.getAttribute(name).array),
      ]
      expect([levels('shownFrom'), levels('shownUntil')]).toEqual([[1], [2]])
    })

    it('pins the band’s wave GLSL, term for term with core’s', () => {
      // An edit to either copy fails here: the text below, and core's values at three fixed points.
      expect(BAND_WAVE_GLSL).toBe(`
  float bandWave(vec2 at, float waveKm) {
    float k = 6.283185307179586 / waveKm;
    float x = at.x * 8000.0;
    float y = at.y * 8000.0;
    return (sin(k * (0.83 * x + 0.56 * y) + 1.3)
      + sin(1.37 * k * (-0.41 * x + 0.91 * y) + 4.1)
      + sin(0.71 * k * (0.97 * x - 0.24 * y) + 2.7)) / 3.0;
  }
`)
      expect(TRIBE_FRAGMENT_SHADER).toContain(BAND_WAVE_GLSL)
      for (const [u, v, wave] of [
        [0.1, 0.2, 150],
        [0.5, 0.5, 300],
        [0.83, 0.07, 60],
      ] as const)
        expect(bandWave(u, v, wave)).toBeCloseTo(reference(u, v, wave), 12)
    })

    it('pins the opacity GLSL its CPU mirror copies, and puts it in the fragment stage', () => {
      // An edit to the GLSL fails here until `shaderOpacity` — compared with core below — is edited to match.
      expect(TRIBE_OPACITY_GLSL).toBe(`
    float fade = smoothstep(0.0, 1.0, clamp((featherShift - vDistance) / featherWidth, 0.0, 1.0));
    float inside = 1.0 - step(0.0, vDistance);
    vec2 framed = vec2(vUv.x, 1.0 - vUv.y);
    float bandWidth = clamp(
      featherWidth * (1.0 + featherIrregularity * bandWave(framed, featherWave)),
      0.0,
      60.0
    );
    float bandInner = clamp(
      featherInner * (1.0 + featherIrregularity * bandWave(framed, featherWave)),
      0.0,
      60.0
    );
    float band = inside * step(bandInner, -vDistance) * mix(0.500, 1.0, step(bandWidth, -vDistance));
    float opacity = mix(fade, band, featherBand);
    // An outlined tribe (CARTO-439) and a distant country (CARTO-447), core's TRIBE_OUTLINED_FEATHER and
    // TRIBE_DISTANT_FEATHER written in, mixed by the style: full within the rim, half to the width, nothing deeper — both
    // limits undulating by their one wave, as the Cartographer draws them.
    float wide = step(3.5, vStyle);
    float distant = step(2.5, vStyle) * (1.0 - wide);
    float rimWave = 1.0 + mix(0.500, 0.000, distant) * bandWave(framed, 150.0);
    float rimInner = clamp(mix(10.0, 15.0, distant) * rimWave, 0.0, 60.0);
    float rimOuter = clamp(mix(20.0, 30.0, distant) * rimWave, 0.0, 60.0);
    float rim = inside * mix(1.0, 0.500 * (1.0 - step(rimOuter, -vDistance)), step(rimInner, -vDistance));
    // A tribe's margin (CARTO-447), core's TRIBE_MARGIN_FEATHER written in: nothing within the rim, half to the width,
    // full deeper — both limits undulating by its own wave.
    float marginWave = 1.0 + 0.500 * bandWave(framed, 150.0);
    float marginInner = clamp(3.0 * marginWave, 0.0, 60.0);
    float marginOuter = clamp(17.0 * marginWave, 0.0, 60.0);
    float margin = inside * step(marginInner, -vDistance) * mix(0.500, 1.0, step(marginOuter, -vDistance));
    // Tribe 4's wide band (CARTO-808), core's TRIBE_WIDE_FEATHER written in: the margin's rule at
    // its own widths and wave, over a distance rounded inside.
    float wideWave = 1.0 + 0.600 * bandWave(framed, 500.0);
    float wideInner = clamp(6.0 * wideWave, 0.0, 60.0);
    float wideOuter = clamp(40.0 * wideWave, 0.0, 60.0);
    float wideBand = inside * step(wideInner, -vDistance) * mix(0.500, 1.0, step(wideOuter, -vDistance));
    // The style's number (TRIBE_STYLE_CODES): 0 the band, 1 the outlined rim, 2 the margin, 3 the distant country's rim,
    // 4 the wide band.
    opacity = mix(opacity, rim, step(0.5, vStyle) * (1.0 - step(1.5, vStyle)) + distant);
    opacity = mix(opacity, margin, step(1.5, vStyle) * (1.0 - step(2.5, vStyle)));
    opacity = mix(opacity, wideBand, wide);
    float beyond = step(0.000001, vDistance);
    float free = step(0.0, vClaimed) * step(0.5, vLand);
    opacity *= 1.0 - beyond * (1.0 - free);
`)
      expect(TRIBE_FRAGMENT_SHADER).toContain(TRIBE_OPACITY_GLSL)
    })

    // ATLAS-828: a vassal tribe comes in as its suzerain's colour leaves it — `levelOpacity`, written in GLSL.
    it('shows the year’s homage at the detail it is told, a tribe hidden until its level', () => {
      const layer = createTribeLayer(options())
      expect(uniform(layer, 'detail')).toBe(0)
      layer.setDetail(1.5)
      expect(uniform(layer, 'detail')).toBe(1.5)
      expect(TRIBE_SHOWN_GLSL).toBe(
        'vShown = (shownFrom < 0.5 ? 1.0 : clamp(detail - (shownFrom - 1.0), 0.0, 1.0))' +
          ' * (shownUntil < 0.5 ? 1.0 : 1.0 - clamp(detail - (shownUntil - 1.0), 0.0, 1.0));'
      )
      expect(TRIBE_VERTEX_SHADER).toContain(TRIBE_SHOWN_GLSL)
      expect(TRIBE_FRAGMENT_SHADER).toContain('opacity * vShown')
    })

    // CARTO-447: the style's varying was renamed in the vertex stage and left under its old name in the fragment stage —
    // a shader that no test compiles and the browser refuses. Mutation: the fragment stage reading `vOutlined`.
    it('reads in the fragment stage only the varyings the vertex stage writes', () => {
      expect(varyings(TRIBE_FRAGMENT_SHADER)).toEqual(varyings(TRIBE_VERTEX_SHADER))
    })
  })

  describe('managed errors', () => {
    it('divides by a hair rather than by zero for a width of zero — a hard edge', () => {
      const layer = createTribeLayer(options({ feather: { mode: 'inset', widthKm: 0 } }))
      expect(uniform(layer, 'featherWidth')).toBeGreaterThan(0)
      expect(uniform(layer, 'featherShift')).toBe(0)
    })
  })

  describe('unmanaged errors', () => {
    it('says so when a uniform it writes has gone missing', () => {
      const layer = createTribeLayer(options())
      delete layer.object.material.uniforms.featherShift
      expect(() => {
        layer.setFeather({ mode: 'outset', widthKm: 10 })
      }).toThrow(/featherShift/)
    })
  })

  describe('edge cases', () => {
    it('frees its geometry and material, and leaves the texture to its owner', () => {
      const map = new DataTexture(new Uint8Array(16), 2, 2)
      const layer = createTribeLayer(options({ map }))
      const geometry = vi.spyOn(layer.object.geometry, 'dispose')
      const material = vi.spyOn(layer.object.material, 'dispose')
      const texture = vi.spyOn(map, 'dispose')
      layer.dispose()
      expect(geometry).toHaveBeenCalled()
      expect(material).toHaveBeenCalled()
      expect(texture).not.toHaveBeenCalled()
    })
  })
})
