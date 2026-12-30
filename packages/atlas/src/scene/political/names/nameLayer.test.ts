import { Color, MultiplyBlending, NormalBlending } from 'three'
import { describe, expect, it, vi } from 'vitest'

import { createSeparateImagesBlur } from '../../blur/separateImages'
import { createSharedImagesBlur } from '../../blur/sharedImages'

import {
  NAME_BLUR_LAYER,
  NAME_RENDER_ORDER,
  createNameLayer,
  haloAtZoom,
  levelWeight,
} from './nameLayer'

import type { NameLayerOptions } from './nameLayer'
import type { PlacedYearName } from '@europe-historical-atlas/core/pipeline/yearNames'
import type { Mesh, ShaderMaterial } from 'three'

/**
 * A name of one letter for a territory.
 * @param territory - whose
 * @returns the name, placed
 */
const name = (territory: string): PlacedYearName => ({
  territory,
  text: 'A',
  form: 'short',
  piece: 0,
  size: 2,
  glyphs: [{ x: 5, y: 5, angle: 0 }],
})

/**
 * A layer of two levels, one letter each.
 * @returns its options
 */
function options(): NameLayerOptions {
  return {
    names: {
      levels: [
        { placed: [name('king')], tooSmall: [] },
        { placed: [name('duke')], tooSmall: [] },
      ],
      gridWidth: 11,
      gridHeight: 11,
      unnamed: [],
    },
    sheet: {
      image: document.createElement('canvas'),
      halo: document.createElement('canvas'),
      cells: new Map([['A', { u0: 0, u1: 1, v0: 0, v1: 1, advance: 0.5 }]]),
      ascent: 0.75,
      descent: 0.25,
    },
    draped: (u, v) => [u, 0, v],
    ink: '#3b2614',
    opacity: 0.5,
    haloOpacity: 0.25,
    haloCells: 1,
    blurMethod: createSeparateImagesBlur(),
    inverted: new Set(),
    faint: new Set(),
    faintOpacity: 0.3,
  }
}

/**
 * The layer's meshes: each level's white edge, then its ink.
 * @param layer - the layer
 * @param layer.object - its group
 * @param layer.object.children - two meshes per level
 * @returns them, typed
 */
const meshes = (layer: { object: { children: unknown[] } }): Mesh<never, ShaderMaterial>[] =>
  // The blur's quad, never culled, left out: the letters' meshes alone.
  (layer.object.children as Mesh<never, ShaderMaterial>[]).filter((mesh) => mesh.frustumCulled)

/**
 * Each level's ink mesh.
 * @param layer - the layer
 * @param layer.object - its group
 * @param layer.object.children - two meshes per level
 * @returns the inks, by level
 */
const inks = (layer: { object: { children: unknown[] } }): Mesh<never, ShaderMaterial>[] =>
  meshes(layer).filter((_, at) => at % 2 === 1)

/**
 * Each level's white-edge mesh.
 * @param layer - the layer
 * @param layer.object - its group
 * @param layer.object.children - two meshes per level
 * @returns the edges, by level
 */
const edges = (layer: { object: { children: unknown[] } }): Mesh<never, ShaderMaterial>[] =>
  meshes(layer).filter((_, at) => at % 2 === 0)

describe('levelWeight', () => {
  it('shows a level fully at its own detail, half at half a level, none a level away', () => {
    expect([
      levelWeight(1, 1),
      levelWeight(1, 1.5),
      levelWeight(1, 0),
      levelWeight(1, 2.2),
    ]).toEqual([1, 0.5, 0, 0])
  })
})

describe('haloAtZoom', () => {
  const screen = {
    haloWholeZoom: 0.2,
    haloGoneZoom: 0.6,
    tribeEdgeClose: 0.3,
  }

  it('keeps the white edge whole up to its zoom, gone from the other, half-way between', () => {
    expect(haloAtZoom(0, screen)).toBe(1)
    expect(haloAtZoom(0.4, screen)).toBeCloseTo(0.5, 9)
    expect(haloAtZoom(0.9, screen)).toBe(0)
  })

  it('steps at one zoom when the two are set alike, rather than dividing by nothing', () => {
    const step = { ...screen, haloWholeZoom: 0.5, haloGoneZoom: 0.5 }
    expect([haloAtZoom(0.49, step), haloAtZoom(0.5, step)]).toEqual([1, 0])
  })
})

/**
 * The first level's four meshes when its territory is inverted: its own edge and ink, then the inverted ones.
 * @returns the layer and the inverted pair
 */
function invertedKing(): {
  layer: ReturnType<typeof createNameLayer>
  edge: Mesh<never, ShaderMaterial> | undefined
  ink: Mesh<never, ShaderMaterial> | undefined
} {
  const layer = createNameLayer({ ...options(), inverted: new Set(['king']) })
  const [, , edge, ink] = meshes(layer)
  return { layer, edge, ink }
}

describe('createNameLayer', () => {
  describe('happy path', () => {
    it('builds each level’s white edge and its ink, hidden until a detail is set, the ink over the edge', () => {
      const layer = createNameLayer(options())
      expect(meshes(layer)).toHaveLength(4)
      expect(meshes(layer).every((mesh) => !mesh.visible)).toBe(true)
      expect(edges(layer)[0]?.renderOrder).toBe(NAME_RENDER_ORDER)
      expect(inks(layer)[0]?.renderOrder).toBe(NAME_RENDER_ORDER + 1)
      expect(edges(layer)[0]?.geometry).toBe(inks(layer)[0]?.geometry)
    })

    it('inks in multiply, with the premultiplied alpha three needs for it, over the relief', () => {
      const material = inks(createNameLayer(options()))[0]?.material
      expect(material?.blending).toBe(MultiplyBlending)
      expect(material?.premultipliedAlpha).toBe(true)
      expect([material?.depthWrite, material?.depthTest]).toEqual([false, false])
    })

    it('draws the edge from the sheet’s field, off the letters, in the ordinary blend', () => {
      const material = edges(createNameLayer(options()))[0]?.material
      expect(material?.blending).toBe(NormalBlending)
      expect(Object.keys(material?.uniforms ?? {}).sort()).toEqual([
        'edge',
        'field',
        'fieldEm',
        'letters',
        'opacity',
        'tone',
        'width',
      ])
    })
  })

  describe('variants', () => {
    it('shows the level the detail is at, the ink and the edge at their opacities', () => {
      const layer = createNameLayer(options())
      layer.setDetail(0)
      expect(inks(layer).map((mesh) => mesh.visible)).toEqual([true, false])
      expect([
        inks(layer)[0]?.material.uniforms.opacity?.value,
        edges(layer)[0]?.material.uniforms.opacity?.value,
      ]).toEqual([0.5, 0.25])
    })

    // The dev, 2026-10-29: the names fade in with the countries and the events at startup.
    it('shows the names by the share they have come in, ink and edge alike', () => {
      const layer = createNameLayer(options())
      layer.setDetail(0)
      layer.setReveal(0.5)
      expect([
        inks(layer)[0]?.material.uniforms.opacity?.value,
        edges(layer)[0]?.material.uniforms.opacity?.value,
      ]).toEqual([0.25, 0.125])
    })

    it('crosses from one level to the next as the detail moves between them', () => {
      const layer = createNameLayer(options())
      layer.setDetail(0.5)
      expect(
        inks(layer).map((mesh) => mesh.material.uniforms.opacity?.value as number | undefined)
      ).toEqual([0.25, 0.25])
    })

    it('gives the white edge whole from afar and gone close up', () => {
      const layer = createNameLayer(options())
      const screen = {
        haloWholeZoom: 0.1,
        haloGoneZoom: 0.4,
        tribeEdgeClose: 0.3,
      }
      const edge = (): number | undefined =>
        edges(layer)[0]?.material.uniforms.edge?.value as number | undefined
      layer.setZoom(0, screen)
      expect(edge()).toBe(1)
      layer.setZoom(0.6, screen)
      expect(edge()).toBe(0)
    })
  })

  // The dev, 2026-10-29: « pour les tribus, leur nom, tu vas inverser le noir et le blanc ».
  describe('inverted names', () => {
    it('writes an inverted territory’s name in white, laid over the map, on an edge of the ink’s colour', () => {
      const { edge, ink } = invertedKing()
      expect(ink?.material.blending).toBe(NormalBlending)
      expect((ink?.material.uniforms.ink?.value as Color).getHexString()).toBe('ffffff')
      expect((edge?.material.uniforms.tone?.value as Color).getHexString()).toBe(
        new Color('#3b2614').getHexString()
      )
    })

    it('keeps the white edge and the multiplied ink for the names that are not inverted', () => {
      const layer = createNameLayer({ ...options(), inverted: new Set(['king']) })
      const duke = meshes(layer).slice(4)
      expect((duke[0]?.material.uniforms.tone?.value as Color).getHexString()).toBe('ffffff')
      expect(duke[1]?.material.blending).toBe(MultiplyBlending)
    })

    it('shows the inverted names with their level, at its opacities', () => {
      const { layer, edge, ink } = invertedKing()
      layer.setDetail(0)
      expect([ink?.visible, ink?.material.uniforms.opacity?.value]).toEqual([true, 0.5])
      expect([edge?.visible, edge?.material.uniforms.opacity?.value]).toEqual([true, 0.25])
    })

    // The dev, 2026-10-29: « tu vois le liseré ? Tu le mets, très fin ».
    it('keeps the inverted names’ edge close up, thinned to its share, where the white edge is gone', () => {
      const { layer, edge } = invertedKing()
      const ordinary = edges(layer)[0]
      const screen = {
        haloWholeZoom: 0.1,
        haloGoneZoom: 0.4,
        tribeEdgeClose: 0.3,
      }
      const uniform = (mesh: typeof edge, name: string): unknown =>
        mesh?.material.uniforms[name]?.value
      layer.setZoom(0, screen)
      expect([uniform(edge, 'edge'), uniform(edge, 'width')]).toEqual([1, 1])
      layer.setZoom(0.6, screen)
      expect([uniform(ordinary, 'edge'), uniform(edge, 'edge'), uniform(edge, 'width')]).toEqual([
        0, 1, 0.3,
      ])
    })

    it('frees the inverted names’ geometry and materials on disposal', () => {
      const { layer, edge, ink } = invertedKing()
      if (edge === undefined || ink === undefined) throw new Error('no inverted name')
      const spies = [
        vi.spyOn(ink.geometry, 'dispose'),
        vi.spyOn(ink.material, 'dispose'),
        vi.spyOn(edge.material, 'dispose'),
      ]
      layer.dispose()
      expect(spies.map((spy) => spy.mock.calls.length)).toEqual([1, 1, 1])
    })
  })

  // CARTO-447: a distant country's name is a country's — the multiplied ink — faint, with no white edge.
  describe('faint names', () => {
    it('writes a faint territory’s name in the ordinary ink, multiplied, with no edge of its own', () => {
      const layer = createNameLayer({ ...options(), faint: new Set(['king']) })
      const [ordinaryEdge, ordinaryInk, faint, ...rest] = meshes(layer)
      expect([meshes(layer).length, rest.length]).toEqual([5, 2])
      expect(faint?.material.blending).toBe(MultiplyBlending)
      expect((faint?.material.uniforms.ink?.value as Color).getHexString()).toBe(
        new Color('#3b2614').getHexString()
      )
      expect([ordinaryEdge?.geometry, ordinaryInk?.geometry].includes(faint?.geometry)).toBe(false)
    })

    it('shows the faint names with their level, at their own opacity, the level’s share taken of it', () => {
      const layer = createNameLayer({ ...options(), faint: new Set(['king']) })
      const faint = meshes(layer)[2]
      layer.setDetail(0)
      layer.setWatermark(0.5)
      expect([faint?.visible, faint?.material.uniforms.opacity?.value]).toEqual([true, 0.15])
    })

    it('frees the faint names’ geometry and material on disposal', () => {
      const layer = createNameLayer({ ...options(), faint: new Set(['king']) })
      const faint = meshes(layer)[2]
      if (faint === undefined) throw new Error('no faint name')
      const spies = [vi.spyOn(faint.geometry, 'dispose'), vi.spyOn(faint.material, 'dispose')]
      layer.dispose()
      expect(spies.map((spy) => spy.mock.calls.length)).toEqual([1, 1])
    })
  })

  // L3: N/A — it refuses nothing itself; the geometry refuses a letter with no cell (`nameGeometry`).
  // L4: N/A — no async work.

  describe('watermark', () => {
    it('halves every name’s ink and white edge at a watermark of one half, the level’s weight kept', () => {
      const layer = createNameLayer(options())
      layer.setDetail(0)
      layer.setZoom(1, { haloWholeZoom: 0.1, haloGoneZoom: 0.4, tribeEdgeClose: 0.3 })
      layer.setWatermark(0.5)
      expect([
        inks(layer)[0]?.material.uniforms.opacity?.value,
        edges(layer)[0]?.material.uniforms.opacity?.value,
      ]).toEqual([0.25, 0.125])
    })
  })

  // The dev, 2026-10-29: « applique le même flou sur les noms ». The ink is drawn into the blur's image in the
  // ordinary blend, then multiplied into the map by the blur's quad; the white edge stays crisp.
  describe('blur', () => {
    it('moves the ink to its own layer in the ordinary blend once blurred, and back in multiply once not', () => {
      const layer = createNameLayer(options())
      layer.setBlur(1)
      expect(
        inks(layer).map((ink) => [ink.layers.isEnabled(NAME_BLUR_LAYER), ink.material.blending])
      ).toEqual([
        [true, NormalBlending],
        [true, NormalBlending],
      ])
      expect(edges(layer).every((edge) => edge.layers.isEnabled(0))).toBe(true)
      layer.setBlur(0)
      expect(inks(layer).map((ink) => [ink.layers.isEnabled(0), ink.material.blending])).toEqual([
        [true, MultiplyBlending],
        [true, MultiplyBlending],
      ])
    })

    // ATLAS-304: where the method draws no blur (under the lighter method's threshold), the ink stays on the camera's
    // layer, so it must keep its own multiply.
    it('keeps the ink crisp in multiply for a reach its blur method does not draw', () => {
      const layer = createNameLayer({ ...options(), blurMethod: createSharedImagesBlur() })
      layer.setBlur(0.2)
      expect(inks(layer).map((ink) => [ink.layers.isEnabled(0), ink.material.blending])).toEqual([
        [true, MultiplyBlending],
        [true, MultiplyBlending],
      ])
    })

    it('multiplies the blurred ink into the map, at the ink’s rank', () => {
      const layer = createNameLayer(options())
      const quad = (layer.object.children as Mesh<never, ShaderMaterial>[]).find(
        (mesh) => !mesh.frustumCulled
      )
      expect([quad?.material.blending, quad?.renderOrder]).toEqual([
        MultiplyBlending,
        NAME_RENDER_ORDER + 1,
      ])
    })
  })

  describe('edge cases', () => {
    it('frees every level’s geometry, both materials, and both sheets’ textures, on disposal', () => {
      const layer = createNameLayer(options())
      const [edge] = edges(layer)
      const [ink] = inks(layer)
      const letters = ink?.material.uniforms.letters?.value as { dispose: () => void } | undefined
      const halo = edge?.material.uniforms.field?.value as { dispose: () => void } | undefined
      if (edge === undefined || ink === undefined || !letters || !halo) throw new Error('no level')
      const spies = [
        vi.spyOn(ink.geometry, 'dispose'),
        vi.spyOn(ink.material, 'dispose'),
        vi.spyOn(edge.material, 'dispose'),
        vi.spyOn(letters, 'dispose'),
        vi.spyOn(halo, 'dispose'),
      ]
      layer.dispose()
      expect(spies.map((spy) => spy.mock.calls.length)).toEqual([1, 1, 1, 1, 1])
    })

    it('builds an empty layer for a year with no level', () => {
      const empty = options()
      expect(meshes(createNameLayer({ ...empty, names: { ...empty.names, levels: [] } }))).toEqual(
        []
      )
    })
  })
})
