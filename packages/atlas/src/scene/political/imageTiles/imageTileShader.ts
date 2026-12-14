/**
 * The image tiles' shaders (`imageTileLayer`): the vertex stage reads the relief's uv from the world position, as the
 * fills do; the fragment stage finds its tile in the tier the zoom asks for or the nearest above that holds one, reads
 * its polity and its distances, mixes the tints of the two levels the zoom stands between and darkens the band.
 */

import { SOVEREIGN_BAND_WIDTH_KM } from '@europe-historical-atlas/core/data/vassalBand'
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
 * the polity's index plus one on twelve, the distance at the tier's level on six, at the level below on six.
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
    // The band at the tier's level, and at the level below it when the zoom stands between the two.
    float own = min(float(found.tier), ${top});
    float near = nearAt(p, found.layer, false);
    float km = (abs(own - below) < 0.5 ? mix(near, nearAt(p, found.layer, true), d - below) : near) * bandKm;
    float sovereign = texelFetch(tints, ivec2(index, ${String(levels)}), 0).r;
    float bandShade = bandAt(-km, sovereign, ${SOVEREIGN_BAND_WIDTH_KM.toFixed(3)});
    vec3 base = toSrgb(texture2D(map, vUv).rgb);
    vec3 hue = tint.rgb / max(tint.a, 1e-3);
    vec3 tinted = base + (blend(base, hue) - base) * strength * tint.a;
    tinted *= mix(1.0, bandShade, strength * tint.a);
    gl_FragColor = vec4(toLinear(tinted), 1.0);
    #include <colorspace_fragment>
  }
`
}
