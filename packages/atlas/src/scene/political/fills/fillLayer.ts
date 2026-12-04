/**
 * The polities' colour laid on the relief as geometry, cut from the same outlines as the border lines.
 *
 * Until 2026-10-16 an authored year's colour went through a 1.9 km grid baked into the terrain texture,
 * and at close zoom it missed the border line by a cell. This layer draws the triangles of
 * `core/pipeline/fillTriangles` instead: each lies in one plane of the relief, so it is lifted onto the
 * terrain plane by plane — never bilinearly, which would float it over a valley or sink it under a ridge.
 *
 * The colour is composited onto the baked terrain *in the shader*: the fragment reads the texture under it
 * and blends the polity's tint over it with the bake's own four formulas (`BLEND_GLSL` in `../tintOnRelief`, the
 * bake's `blendChannel` rewritten in GLSL, which cannot import it), in sRGB as the bake does.
 *
 * **The base is the finished terrain, hillshade included** — the bake used to put the tint *under* the
 * hillshade. Over the shading is what the Cartographer does with its own fills on the same backdrop, so the
 * two applications now agree; the price is that `normal` paints the shading out, and that `overlay` reads
 * a little stronger in the valleys. Chosen 2026-10-16, to be judged by the dev on screen.
 *
 * **Homage as a level of detail** (ATLAS-253): each vertex carries one tint per display level — level `k`
 * the colour of its polity's ancestor at depth `min(k, depth)` — and the vertex stage mixes the two levels
 * around a `detail` uniform the zoom sets. Zooming writes one float; no buffer is rewritten and no triangle
 * recut. The tint is constant over a polity, so mixing per vertex is exact. The level count is compiled
 * into the shader; each level costs one attribute, against WebGL's floor of 16 per vertex. A tint carries an alpha:
 * painted, or bare at a level an uncoloured polity is worn (CARTO-445).
 *
 * **A vassal's band** (ATLAS-398): two more attributes — the polity's depth of homage when it wears the band, and each
 * vertex's distance to its outline, measured in the worker (`core/pipeline/vassalBands`); the width is core's constant,
 * compiled into the shader (the dev, 2026-11-09: no panel setting for it).
 * The band's colour is laid at half over the terrain the fragment reads, so nothing becomes transparent; it is revealed
 * by the same `detail` that reveals the vassal's colour, so from afar a vassal is filled whole in its suzerain's.
 *
 * **By tile** (ATLAS-638): when the worker hands the triangles sorted by tile (`FillArrays.tileRanges`), the layer is one
 * mesh a tile — each a range of the one index buffer, over the same vertex buffers, with its tile's own bounds — so the
 * renderer leaves out the tiles the camera does not see. Nothing is uploaded twice: the meshes share every buffer and
 * the material.
 */

import {
  Box3,
  BufferGeometry,
  Float32BufferAttribute,
  Group,
  Mesh,
  ShaderMaterial,
  Sphere,
  Uint32BufferAttribute,
  Uint8BufferAttribute,
  Vector3,
} from 'three'

import { TINT_BYTES, fillBuffers } from '@europe-historical-atlas/core/pipeline/fillBuffers'

import { FILL_POLYGON_OFFSET, MODE_INDEX, landUniforms, setUniform } from '../tintOnRelief'

import {
  FILL_FRAGMENT_SHADER,
  bandKmAttribute,
  fillVertexShader,
  tintAttribute,
} from './fillShader'

import type { TintLook } from '../tintOnRelief'
import type { FillArrays, FillGeometry } from '@europe-historical-atlas/core/pipeline/fillBuffers'
import type { FillTileRange } from '@europe-historical-atlas/core/pipeline/fillTileRanges'
import type { BlendMode } from '@europe-historical-atlas/core/pipeline/terrainOptions'
import type { BufferAttribute, Object3D, Texture } from 'three'

/**
 * Draw order of the fills: after the relief (0), whose depth they test against, and before every line —
 * the borders' order starts at `BORDER_RENDER_ORDER`.
 */
export const FILL_RENDER_ORDER = 1

/**
 * Cells of the relief along the side of a fills' tile (ATLAS-638) — about 970 km at the DEM's 7.6 km a cell: some fifty
 * tiles hold something on a map of Europe, so from afar the fills cost some fifty draws where they cost one. A first
 * value, to tune by measure (`files/plans/atlas/tiles.md`).
 */
export const FILL_TILE_CELLS = 128

/** The look the fills are blended with, and the plane they lie on. */
export interface FillLayerLook extends TintLook {
  /** World-space width of the map plane on X. */
  worldWidth: number
  /** World-space depth of the map plane on Z. */
  worldDepth: number
}

/**
 * What the fill layer is built from: its arrays laid already — in the worker, on a change of year (ATLAS-396) — or its
 * geometry, laid here; and the look it is blended with.
 */
export type FillLayerOptions = FillLayerLook & ({ arrays: FillArrays } | FillGeometry)

/** The fill as one renderable, and what can change on it without a rebuild. */
export interface FillLayer {
  /**
   * What to add to the scene; scale it with the relief's exaggeration. The one mesh of fills laid as one run, or a
   * group of a mesh a tile.
   */
  readonly object: Object3D
  /**
   * The meshes drawn: one, or one a tile — none for a year sorted by tile that fills no polity — all sharing one
   * material and the same vertex buffers.
   */
  readonly meshes: readonly Mesh<BufferGeometry, ShaderMaterial>[]
  /**
   * Composite onto a freshly baked terrain.
   * @param map - the new texture
   * @returns nothing
   */
  setMap: (map: Texture) => void
  /**
   * Retune the blend, which needs no rebuild.
   * @param mode - how the tint blends over the terrain
   * @param strength - how much of the blended colour is kept
   * @returns nothing
   */
  setLook: (mode: BlendMode, strength: number) => void
  /**
   * Show the levels of homage the zoom calls for, which needs no rebuild.
   * @param detail - the display level, continuous: `1.5` is halfway from level 1 to level 2
   * @returns nothing
   */
  setDetail: (detail: number) => void
  /**
   * Free the geometry and the material; the texture is the caller's and is left alone. Remove the object
   * from the scene first.
   * @returns nothing
   */
  dispose: () => void
}

/**
 * Build the fill layer.
 * @param options - the fills' arrays, or their geometry to lay; and the look
 * @returns the layer
 */
export function createFillLayer(options: FillLayerOptions): FillLayer {
  // The geometry: the positions, one tint attribute per level of homage and the vassals' band — laid already, or laid
  // now.
  const arrays = 'arrays' in options ? options.arrays : fillBuffers(options)
  // The buffers, made once: every mesh of the layer reads the same ones, so each is uploaded once.
  const index = new Uint32BufferAttribute(arrays.indices, 1)
  const attributes = fillAttributes(arrays)
  const { tints } = arrays
  // The material blends the tint over the baked terrain, with the bake's own mode and strength.
  const material = new ShaderMaterial({
    uniforms: {
      map: { value: options.map },
      strength: { value: options.strength },
      mode: { value: MODE_INDEX[options.mode] },
      ...landUniforms(options.land),
      plane: { value: [options.worldWidth, options.worldDepth] },
      // The deepest level until the zoom says otherwise: every polity in its own colour, as before levels.
      detail: { value: tints.length - 1 },
    },
    vertexShader: fillVertexShader(tints.length),
    fragmentShader: FILL_FRAGMENT_SHADER,
    // Coplanar with the relief by construction, so it is pulled forward in depth to win against it — a
    // slope-scaled offset, which is what a coplanar surface needs, not a lift that would show at an angle.
    polygonOffset: true,
    polygonOffsetFactor: FILL_POLYGON_OFFSET.factor,
    polygonOffsetUnits: FILL_POLYGON_OFFSET.units,
    depthWrite: false,
  })
  // One mesh a tile, or one for the whole when the fills came as one run — after the relief, so the depth it wrote is
  // there to test against.
  const meshes = (arrays.tileRanges ?? [null]).map((range) => {
    const mesh = new Mesh(fillGeometry(attributes, index, range), material)
    mesh.renderOrder = FILL_RENDER_ORDER
    return mesh
  })
  const object = groupOf(meshes)
  // The handle: every setter only writes a uniform, so nothing is rebuilt.
  return {
    object,
    meshes,
    setMap(map: Texture): void {
      setUniform(material, 'map', map, 'fill layer')
    },
    setLook(mode: BlendMode, strength: number): void {
      setUniform(material, 'mode', MODE_INDEX[mode], 'fill layer')
      setUniform(material, 'strength', strength, 'fill layer')
    },
    setDetail(detail: number): void {
      setUniform(material, 'detail', detail, 'fill layer')
    },
    dispose(): void {
      // The meshes share their buffers: freeing each geometry frees them once, the next finds them gone.
      for (const mesh of meshes) mesh.geometry.dispose()
      material.dispose()
    },
  }
}

/**
 * The layer's vertex buffers: the positions, the vassals' band and one tint a level of homage.
 * @param arrays - the fills' arrays
 * @returns each buffer under the name the shader reads it by
 */
function fillAttributes(arrays: FillArrays): Record<string, BufferAttribute> {
  const attributes: Record<string, BufferAttribute> = {
    position: new Float32BufferAttribute(arrays.positions, 3),
    // The bands (ATLAS-398, ATLAS-603): each vertex's depth of homage, read as a number, and at each level its distance
    // to the outline of the colour it wears there.
    bandDepth: new Uint8BufferAttribute(arrays.bandDepth, 1, false),
  }
  arrays.bandKm.forEach((km, level) => {
    attributes[bandKmAttribute(level)] = new Float32BufferAttribute(km, 1)
  })
  arrays.tints.forEach((bytes, level) => {
    attributes[tintAttribute(level)] = new Uint8BufferAttribute(bytes, TINT_BYTES, true)
  })
  return attributes
}

/**
 * A geometry over the layer's buffers: all of them, or one tile's run with its own bounds.
 * @param attributes - the layer's vertex buffers, by name
 * @param index - the layer's index buffer
 * @param range - the tile's run and ball; `null` for the whole
 * @returns the geometry
 */
function fillGeometry(
  attributes: Readonly<Record<string, BufferAttribute>>,
  index: BufferAttribute,
  range: FillTileRange | null
): BufferGeometry {
  const geometry = new BufferGeometry()
  for (const [name, attribute] of Object.entries(attributes)) geometry.setAttribute(name, attribute)
  geometry.setIndex(index)
  if (range === null) return geometry
  geometry.setDrawRange(range.start, range.count)
  // The tile's own ball, which the renderer culls it by: computed from the positions, it would be the whole map's.
  const [x, y, z, radius] = range.sphere
  const centre = new Vector3(x, y, z)
  geometry.boundingSphere = new Sphere(centre, radius)
  // And the box around that ball, so nothing computes one from the positions — every vertex of the year, read once a
  // tile (review ARCH-001).
  geometry.boundingBox = new Box3().setFromCenterAndSize(
    centre,
    new Vector3(2 * radius, 2 * radius, 2 * radius)
  )
  return geometry
}

/**
 * What stands for the layer in the scene: its one mesh, or a group of its meshes.
 * @param meshes - the layer's meshes
 * @returns the mesh when there is one, a group otherwise
 */
function groupOf(meshes: readonly Mesh[]): Object3D {
  const [only] = meshes
  if (only !== undefined && meshes.length === 1) return only
  const group = new Group()
  for (const mesh of meshes) group.add(mesh)
  return group
}
