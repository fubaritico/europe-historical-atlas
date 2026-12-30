/**
 * The image tiles' shaders (`imageTileLayer`): the vertex stage reads the relief's uv from the world position, as the
 * fills do; the fragment stage finds its tile in the tier the zoom asks for or the nearest above that holds one, reads
 * its territory and its distances, mixes the tints of the two levels the zoom stands between and darkens the band.
 */

import {
  SOVEREIGN_BAND_SHADE,
  SOVEREIGN_BAND_WIDTH_KM,
  VASSAL_BAND_SHADE,
  VASSAL_BAND_WIDTH_KM,
  bandShadeAt,
} from '@europe-historical-atlas/core/data/vassalBand'
import { IMAGE_DISTANCE_STEPS } from '@europe-historical-atlas/core/pipeline/imageTiles'

import { BAND_FUNCTION_GLSL } from '../fills/fillShader'
import { BLEND_GLSL, LAND_GLSL } from '../tintOnRelief'

/** How many tiers the shader reads: the pyramid of `core/pipeline/imageTiles`. */
export const IMAGE_TILE_TIERS = 4

/** The vertex stage: the relief's uv from the world position, as the fills compute it. */
export const IMAGE_TILE_VERTEX_SHADER = /* glsl */ `
  uniform vec2 plane;
  varying vec2 vUv;
  void main() {
    vUv = vec2(position.x / plane.x + 0.5, 0.5 - position.z / plane.y);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`

/** The fragment stage's uniforms. */
const UNIFORMS_GLSL = /* glsl */ `
  precision highp sampler2DArray;
  #define TIERS ${String(IMAGE_TILE_TIERS)}
  uniform sampler2D map;
  uniform float strength;
  uniform sampler2DArray tiles;
  uniform sampler2D pages;
  uniform sampler2D tints;
  uniform float tierRow[TIERS];
  uniform vec2 tierGrid[TIERS];
  uniform vec2 tierTile[TIERS];
  uniform float tilePx;
  uniform float bandKm;
  uniform float tier;
  uniform float detail;
  varying vec2 vUv;
`

/**
 * A tile's pixel unpacked (core's `pipeline/imageTiles`, `tilePixels`): 24 bits in its three colours, its alpha full —
 * the territory's index plus one on twelve, the distance at the tier's level on six, at the next level, one deeper, on six.
 */
const PACKED_GLSL = /* glsl */ `
  #define DISTANCE_STEPS ${IMAGE_DISTANCE_STEPS.toFixed(1)}
  int packedAt(ivec2 px, int layer) {
    vec4 texel = texelFetch(tiles, ivec3(clamp(px, ivec2(0), ivec2(int(tilePx) - 1)), layer), 0);
    ivec3 b = ivec3(texel.rgb * 255.0 + 0.5);
    return (b.r << 16) | (b.g << 8) | b.b;
  }
`

/** A tile's distances read between the four pixels around a point, so the band is smooth between them. */
const DISTANCE_GLSL = /* glsl */ `
  float distanceAt(ivec2 px, int layer, bool next) {
    int bits = packedAt(px, layer);
    return float(next ? bits & 63 : (bits >> 6) & 63) / DISTANCE_STEPS;
  }
  float nearAt(vec2 p, int layer, bool next) {
    vec2 q = p - 0.5;
    ivec2 a = ivec2(floor(q));
    vec2 f = fract(q);
    return mix(
      mix(distanceAt(a, layer, next), distanceAt(a + ivec2(1, 0), layer, next), f.x),
      mix(distanceAt(a + ivec2(0, 1), layer, next), distanceAt(a + ivec2(1, 1), layer, next), f.x),
      f.y
    );
  }
`

/**
 * The tile under a point: in the tier the zoom asks for, or the nearest above it that holds one — `layer` `-1` when none
 * does.
 */
const LOOKUP_GLSL = /* glsl */ `
  struct Found { int layer; int tier; vec2 at; };
  Found tileAt(vec2 g) {
    Found found = Found(-1, 0, vec2(0.0));
    for (int k = TIERS - 1; k >= 0; k--) {
      if (float(k) > tier + 0.5 || found.layer >= 0) continue;
      vec2 at = g / tierTile[k];
      if (at.x < 0.0 || at.y < 0.0 || at.x >= tierGrid[k].x || at.y >= tierGrid[k].y) continue;
      float page = texelFetch(pages, ivec2(int(at.x), int(at.y + tierRow[k])), 0).r * 255.0 - 1.0;
      if (page > -0.5) found = Found(int(page + 0.5), k, at);
    }
    return found;
  }
`

const bandAt = (km: number, sovereign: boolean): number =>
  sovereign
    ? bandShadeAt(SOVEREIGN_BAND_SHADE, -km, SOVEREIGN_BAND_WIDTH_KM)
    : bandShadeAt(VASSAL_BAND_SHADE, -km, VASSAL_BAND_WIDTH_KM)

/**
 * What a fragment's colour is multiplied by, as the fragment stage computes its band — **on the CPU, expression for
 * expression**, so a test can hold the tiles' band against the fills' (`fills/fillShader.shaderBandShade`) without a GPU
 * (review QUAL-001, 2026-12-14). The sovereigns' width is the constant: it undulates only were
 * `SOVEREIGN_BAND_IRREGULARITY` above nought, which a test pins (review QUAL-002).
 * @param at - what one fragment reads
 * @param at.tier - the tier of the tile it found
 * @param at.nearKm - the tile's distance at its tier's level, km, positive inside
 * @param at.nextKm - its distance at the next level, km
 * @param at.sovereign - whether its territory is a sovereign
 * @param detail - the display level, continuous
 * @param levels - the year's display levels, at least one
 * @returns the multiplier, `VASSAL_BAND_SHADE` or `SOVEREIGN_BAND_SHADE` to `1`
 */
export function tileBandShade(
  at: { tier: number; nearKm: number; nextKm: number; sovereign: boolean },
  detail: number,
  levels: number
): number {
  const top = Math.max(0, levels - 1)
  const d = Math.min(Math.max(detail, 0), top)
  const below = Math.floor(d)
  const above = Math.min(below + 1, top)
  const own = Math.min(at.tier, top)
  const far = own === below ? at.nextKm : at.nearKm
  const lower = bandAt(at.nearKm, below === 0 || at.sovereign)
  return lower + (bandAt(far, above === 0 || at.sovereign) - lower) * (d - below)
}

/**
 * The fragment stage for a year of so many display levels.
 * @param levels - the year's display levels, at least one
 * @returns the GLSL source
 */
export function imageTileFragmentShader(levels: number): string {
  const top = Math.max(0, levels - 1).toFixed(1)
  return /* glsl */ `
  ${UNIFORMS_GLSL}
  ${BLEND_GLSL}
  ${LAND_GLSL}
  ${BAND_FUNCTION_GLSL}
  ${PACKED_GLSL}
  ${DISTANCE_GLSL}
  ${LOOKUP_GLSL}
  void main() {
    if (overWater(vUv)) discard;
    // The map's v runs from the north; the relief's uv from the south.
    Found found = tileAt(vec2(vUv.x, 1.0 - vUv.y));
    if (found.layer < 0) discard;
    vec2 p = fract(found.at) * tilePx;
    int index = (packedAt(ivec2(floor(p)), found.layer) >> 12) - 1;
    if (index < 0) discard;
    // The tints of the two levels the zoom stands between, mixed as the fills mix them.
    float d = clamp(detail, 0.0, ${top});
    float below = floor(d);
    float above = min(below + 1.0, ${top});
    vec4 tint = mix(texelFetch(tints, ivec2(index, int(below)), 0), texelFetch(tints, ivec2(index, int(above)), 0), d - below);
    if (tint.a < 0.01) discard;
    // The band of each of the two levels the zoom stands between, mixed as the tints are — as the fills did
    // (\`fillShader.shaderBandShade\`): at level 0 every territory wears its sovereign's block, so its band is a sovereign's.
    // The tile holds the distances of its tier's level and the next; a tier shown for another level (the one above,
    // while the asked one comes in) gives its own level's for both.
    float own = min(float(found.tier), ${top});
    float near = nearAt(p, found.layer, false) * bandKm;
    float far = abs(own - below) < 0.5 ? nearAt(p, found.layer, true) * bandKm : near;
    float sovereign = texelFetch(tints, ivec2(index, ${String(levels)}), 0).r;
    float bandShade = mix(
      bandAt(-near, below < 0.5 ? 1.0 : sovereign, ${SOVEREIGN_BAND_WIDTH_KM.toFixed(3)}),
      bandAt(-far, above < 0.5 ? 1.0 : sovereign, ${SOVEREIGN_BAND_WIDTH_KM.toFixed(3)}),
      d - below
    );
    vec3 base = toSrgb(texture2D(map, vUv).rgb);
    vec3 hue = tint.rgb / max(tint.a, 1e-3);
    vec3 tinted = base + (blend(base, hue) - base) * strength * tint.a;
    tinted *= mix(1.0, bandShade, strength * tint.a);
    gl_FragColor = vec4(toLinear(tinted), 1.0);
    #include <colorspace_fragment>
  }
`
}
