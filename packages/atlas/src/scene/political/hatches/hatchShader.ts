/**
 * The hatches' shaders (ATLAS-399): each stripe is read from a small image repeated on the ground — **baked, never
 * resized with the zoom** (the dev, 2026-11-09: _"it vibrates when you zoom, because it resizes"_) — and the colour of
 * its polity is blended over the baked terrain as a fill's is.
 *
 * The stripes run at 45° on the map, as in the Cartographer: the image is read along `x + z`, one stripe every
 * `stripeWorld` world units. Each image holds one channel per colour (`hatchTextures`), so its mipmaps — the reduced
 * copies the GPU reads from afar — blend the colours rather than flicker between them.
 */

import {
  BAND_FUNCTION_GLSL,
  BAND_SHADE_GLSL,
  BAND_VARYINGS_GLSL,
  BAND_VERTEX_GLSL,
} from '../fills/fillShader'
import { BLEND_GLSL, LAND_GLSL } from '../tintOnRelief'
import { BAND_WAVE_GLSL } from '../tribes/tribeShader'

/**
 * The name of a hatch colour's attribute.
 * @param rank - the colour's rank in its piece, `0` first
 * @returns `colour0`, `colour1`…
 */
export function hatchColourAttribute(rank: number): string {
  return `colour${String(rank)}`
}

/** The vertex stage: the relief's uv, the stripe coordinate along the diagonal, the piece's colours and their count. */
export const HATCH_VERTEX_SHADER = /* glsl */ `
  attribute vec3 colour0;
  attribute vec3 colour1;
  attribute vec3 colour2;
  attribute vec3 colour3;
  attribute vec4 presence;
  attribute float count;
  attribute float bandDepth;
  attribute float bandKm;
  uniform vec2 plane;
  uniform float stripeWorld;
  uniform float detail;
  ${BAND_VARYINGS_GLSL}
  varying vec2 vUv;
  varying float vStripe;
  varying vec3 vColour0;
  varying vec3 vColour1;
  varying vec3 vColour2;
  varying vec3 vColour3;
  varying vec4 vPresence;
  varying float vCount;
  float kmAt(float level) {
    return bandKm;
  }
  void main() {
    // The relief's uv, as the fills read it: u west→east, v = 1 at the north edge.
    vUv = vec2(position.x / plane.x + 0.5, 0.5 - position.z / plane.y);
    // One unit per stripe, along the diagonal: a stripe is the band between two lines of constant x + z.
    vStripe = (position.x + position.z) / stripeWorld;
    vColour0 = colour0;
    vColour1 = colour1;
    vColour2 = colour2;
    vColour3 = colour3;
    vPresence = presence;
    vCount = count;
    // A contested polity's band, as a fill's: one distance at every level — a piece is its own outline — in a
    // sovereign's look from afar, a vassal's as its colour comes.
    float bandBelow = floor(max(detail, 0.0));
    float bandAbove = bandBelow + 1.0;
    float bandMix = max(detail, 0.0) - bandBelow;
    ${BAND_VERTEX_GLSL}
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`

/**
 * The fragment stage: the stripe's colour, as the weights its image gives each of the piece's colours, then the bake's
 * blend. **Every image is read before the choice**: a texture read inside a branch has no derivatives to choose its
 * mipmap by.
 */
export const HATCH_FRAGMENT_SHADER = /* glsl */ `
  uniform sampler2D map;
  uniform sampler2D stripes2;
  uniform sampler2D stripes3;
  uniform sampler2D stripes4;
  uniform float strength;
  varying vec2 vUv;
  varying float vStripe;
  varying vec3 vColour0;
  varying vec3 vColour1;
  varying vec3 vColour2;
  varying vec3 vColour3;
  varying vec4 vPresence;
  varying float vCount;
  ${BAND_VARYINGS_GLSL}
  ${BLEND_GLSL}
  ${LAND_GLSL}
  ${BAND_WAVE_GLSL}
  ${BAND_FUNCTION_GLSL}
  void main() {
    // Over water nothing is drawn: the colour stops on the land mask's coast (CORE-421).
    if (overWater(vUv)) discard;
    vec4 two = texture2D(stripes2, vec2(vStripe / 2.0, 0.5));
    vec4 three = texture2D(stripes3, vec2(vStripe / 3.0, 0.5));
    vec4 four = texture2D(stripes4, vec2(vStripe / 4.0, 0.5));
    vec4 weights = vCount < 2.5 ? two : (vCount < 3.5 ? three : four);
    // An empty stripe (a polity with no fill, CORE-486) weighs nothing: the tint is the painted stripes' alone, laid only
    // as much as they cover — so from afar, where the stripes blend, the colour pales toward the relief, never darkens.
    vec4 painted = weights * vPresence;
    float cover = painted.r + painted.g + painted.b + painted.a;
    vec3 tint = (painted.r * vColour0 + painted.g * vColour1 + painted.b * vColour2 + painted.a * vColour3)
      / max(cover, 1e-4);
    vec3 base = toSrgb(texture2D(map, vUv).rgb);
    ${BAND_SHADE_GLSL}
    // The painted stripes' result first — tint and band together, as a fully painted piece shows them — then mixed with
    // the bare relief by how much they cover: the cover is applied once, never to the tint and the band apart.
    vec3 full = (base + (blend(base, tint) - base) * strength) * mix(1.0, bandShade, strength);
    vec3 tinted = mix(base, full, cover);
    gl_FragColor = vec4(toLinear(tinted), 1.0);
    #include <colorspace_fragment>
  }
`
