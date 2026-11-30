/**
 * The fills' shaders: the vertex stage mixes the two levels of homage the zoom stands between, the fragment stage
 * blends the tint over the baked terrain as the bake does — **darker within a band at the edge of the colour shown**
 * (ATLAS-597, ATLAS-398, ATLAS-603, `core/data/vassalBand`): at each level, along the outline of the polities wearing
 * one colour there — regular for a vassal and a sovereign alike since ATLAS-597.
 */

import {
  SOVEREIGN_BAND_IRREGULARITY,
  SOVEREIGN_BAND_SHADE,
  SOVEREIGN_BAND_WAVE_KM,
  SOVEREIGN_BAND_WIDTH_KM,
  VASSAL_BAND_SHADE,
  VASSAL_BAND_WIDTH_KM,
  bandShadeAt,
  sovereignBandWidthKm,
} from '@europe-historical-atlas/core/data/vassalBand'
import { bandWave } from '@europe-historical-atlas/core/editor/tribeFeather'

import { BLEND_GLSL, LAND_GLSL } from '../tintOnRelief'
import { BAND_WAVE_GLSL } from '../tribes/tribeShader'

/**
 * The name of a level's tint attribute.
 * @param level - the display level
 * @returns `tint0`, `tint1`…
 */
export function tintAttribute(level: number): string {
  return `tint${String(level)}`
}

/**
 * The vertex stage for a number of levels: the texture coordinate comes from the world position, as the
 * relief's does, and the tint is the mix of the two levels around `detail`.
 * @param levels - how many tint levels the geometry carries, at least one
 * @returns the GLSL source
 */
export function fillVertexShader(levels: number): string {
  // One attribute name per level; the last one is what `tintAt` returns once every test has failed.
  const count = Math.max(1, Math.floor(levels))
  const names = Array.from({ length: count }, (_, level) => tintAttribute(level))
  const last = names[names.length - 1] ?? tintAttribute(0)
  const kms = Array.from({ length: count }, (_, level) => bandKmAttribute(level))
  return /* glsl */ `
  #define LEVELS ${String(count)}
  ${names.map((name) => `attribute vec4 ${name};`).join('\n  ')}
  ${kms.map((name) => `attribute float ${name};`).join('\n  ')}
  attribute float bandDepth;
  uniform vec2 plane;
  uniform float detail;
  varying vec2 vUv;
  varying vec4 vTint;
  ${BAND_VARYINGS_GLSL}
  vec4 tintAt(float level) {
    ${names
      .slice(0, -1)
      .map((name, level) => `if (level < ${String(level)}.5) return ${name};`)
      .join('\n    ')}
    return ${last};
  }
  float kmAt(float level) {
    ${kms
      .slice(0, -1)
      .map((name, level) => `if (level < ${String(level)}.5) return ${name};`)
      .join('\n    ')}
    return ${kms[kms.length - 1] ?? bandKmAttribute(0)};
  }
  void main() {
    // The relief's uv: u west→east, v = 1 at the north edge (z = -depth/2), the texture flipped to match.
    vUv = vec2(position.x / plane.x + 0.5, 0.5 - position.z / plane.y);
    float top = float(LEVELS - 1);
    float d = clamp(detail, 0.0, top);
    float below = floor(d);
    // A bare level is four zeros (CARTO-445): its colour weighs nothing in the mix, and its alpha fades the fill out.
    vTint = mix(tintAt(below), tintAt(min(below + 1.0, top)), d - below);
    // The band of the same two levels, mixed alike (ATLAS-603).
    float bandBelow = below;
    float bandAbove = min(below + 1.0, top);
    float bandMix = d - below;
    ${BAND_VERTEX_GLSL}
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`
}

/**
 * The name of a level's band attribute: each vertex's distance to the outline of the colour it wears at that level.
 * @param level - the display level
 * @returns `bandKm0`, `bandKm1`…
 */
export function bandKmAttribute(level: number): string {
  return `bandKm${String(level)}`
}

/**
 * A polity's band read off its vertex, at the two display levels the zoom stands between (ATLAS-603, the dev,
 * 2026-11-30: *"il faut afficher les bandes partout … tu te bases sur le zoom"*): at each, its distance to the outline of
 * the colour it wears there (`kmAt`), in a sovereign's look where that colour is a sovereign's — level 0, or a sovereign
 * at every level — a vassal's otherwise. So a band runs along every edge of colour the screen shows, as the tints are
 * mixed. Read by the fills' and the hatches' vertex stages, which declare `bandDepth`, a `kmAt(level)`, the locals
 * `bandBelow`, `bandAbove` and `bandMix`, and the five band varyings.
 */
export const BAND_VERTEX_GLSL = /* glsl */ `
    vBelowKm = kmAt(bandBelow);
    vAboveKm = kmAt(bandAbove);
    vBelowSovereign = bandBelow < 0.5 || bandDepth < 0.5 ? 1.0 : 0.0;
    vAboveSovereign = bandAbove < 0.5 || bandDepth < 0.5 ? 1.0 : 0.0;
    vBandMix = bandMix;
`

/** The five band varyings, declared alike by the vertex and the fragment stages. */
export const BAND_VARYINGS_GLSL = /* glsl */ `
  varying float vBelowKm;
  varying float vAboveKm;
  varying float vBelowSovereign;
  varying float vAboveSovereign;
  varying float vBandMix;
`

/**
 * One level's band, as a function at the fragment stage's top: the shade on the outline, lighter inwards, the plain
 * colour from the width on — a sovereign's or a vassal's.
 */
export const BAND_FUNCTION_GLSL = /* glsl */ `
  float bandAt(float km, float sovereign, float sovereignWidth) {
    float shade = mix(${VASSAL_BAND_SHADE.toFixed(3)}, ${SOVEREIGN_BAND_SHADE.toFixed(3)}, sovereign);
    float width = mix(${VASSAL_BAND_WIDTH_KM.toFixed(3)}, sovereignWidth, sovereign);
    return mix(shade, 1.0, clamp(-km / width, 0.0, 1.0));
  }
`

/**
 * What a fragment's colour is multiplied by: the band of the level below the zoom mixed into the band of the level
 * above, as the tints are (ATLAS-603). **Mirrored on the CPU by {@link shaderBandShade}**, expression for expression,
 * which a test compares with core; its own test pins this text.
 */
export const BAND_SHADE_GLSL = /* glsl */ `
    // A gradient from the outline inwards (ATLAS-597): the shade on the outline, the plain colour from the width on.
    float sovereignWidth = ${SOVEREIGN_BAND_WIDTH_KM.toFixed(3)}
      * (1.0 + ${SOVEREIGN_BAND_IRREGULARITY.toFixed(3)} * bandWave(vec2(vUv.x, 1.0 - vUv.y), ${SOVEREIGN_BAND_WAVE_KM.toFixed(1)}))
      / ${(1 + SOVEREIGN_BAND_IRREGULARITY).toFixed(3)};
    float bandShade = mix(
      bandAt(vBelowKm, vBelowSovereign, sovereignWidth),
      bandAt(vAboveKm, vAboveSovereign, sovereignWidth),
      vBandMix
    );
`

/**
 * What a fragment's colour is multiplied by, as {@link BAND_SHADE_GLSL} computes it with what the vertex stage gives —
 * on the CPU, so the shader's band can be compared with core's without a GPU. At each of the two levels the zoom stands
 * between, the band along the outline of the colour worn there; the two mixed as the tints are (ATLAS-603). A
 * sovereign's width would undulate as a tribe's, at most `SOVEREIGN_BAND_WIDTH_KM`, were `SOVEREIGN_BAND_IRREGULARITY`
 * above nought; it is regular since ATLAS-597.
 * @param at - what one fragment reads
 * @param at.levelKm - at each display level, level 0 first, the signed distance to the outline of the colour worn
 *   there, km
 * @param at.bandDepth - its polity's depth of homage, `0` for a sovereign
 * @param at.u - the fragment's frame `u`, for the undulation
 * @param at.v - its frame `v`, north to south
 * @param detail - the display level, continuous
 * @returns the multiplier, `VASSAL_BAND_SHADE` or `SOVEREIGN_BAND_SHADE` to `1`
 */
export function shaderBandShade(
  at: { levelKm: readonly number[]; bandDepth: number; u: number; v: number },
  detail: number
): number {
  const top = Math.max(at.levelKm.length - 1, 0)
  const d = Math.min(Math.max(detail, 0), top)
  const below = Math.floor(d)
  const above = Math.min(below + 1, top)
  const sovereignWidth = sovereignBandWidthKm(bandWave(at.u, at.v, SOVEREIGN_BAND_WAVE_KM))
  const bandAt = (level: number): number => {
    const sovereign = level < 0.5 || at.bandDepth < 0.5
    const km = at.levelKm[level] ?? Number.NaN
    return sovereign
      ? bandShadeAt(SOVEREIGN_BAND_SHADE, km, sovereignWidth)
      : bandShadeAt(VASSAL_BAND_SHADE, km, VASSAL_BAND_WIDTH_KM)
  }
  const lower = bandAt(below)
  return lower + (bandAt(above) - lower) * (d - below)
}

/** The fragment stage: the bake's blend, in sRGB as the bake does it, then back to linear for output. */
export const FILL_FRAGMENT_SHADER = /* glsl */ `
  uniform sampler2D map;
  uniform float strength;
  varying vec2 vUv;
  varying vec4 vTint;
  ${BAND_VARYINGS_GLSL}
  ${BLEND_GLSL}
  ${LAND_GLSL}
  ${BAND_WAVE_GLSL}
  ${BAND_FUNCTION_GLSL}
  void main() {
    // Over water nothing is drawn: the colour stops on the land mask's coast (CORE-421).
    if (overWater(vUv)) discard;
    vec3 base = toSrgb(texture2D(map, vUv).rgb);
    ${BAND_SHADE_GLSL}
    // The band darkens what is drawn, after the blend (ATLAS-597): shading the hue before it was lost in the blend
    // with the relief — the kingdoms' gradient did not show on the dev's screen (2026-11-29). By the fill's painted
    // share, so a bare level is not darkened.
    // CARTO-445, a separate step: a tint's alpha is its painted share (255 painted, four zeros bare), so the mix of two
    // levels is premultiplied by construction — divided back, the hue; multiplied in, the fade toward bare ground.
    vec3 hue = vTint.rgb / max(vTint.a, 1e-3);
    vec3 tinted = base + (blend(base, hue) - base) * strength * vTint.a;
    tinted *= mix(1.0, bandShade, strength * vTint.a);
    gl_FragColor = vec4(toLinear(tinted), 1.0);
    #include <colorspace_fragment>
  }
`
