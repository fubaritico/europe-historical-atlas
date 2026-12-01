import {
  BoxGeometry,
  CylinderGeometry,
  Group,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  Scene,
} from 'three'
import { describe, expect, it } from 'vitest'

import { ICON_SHADOW_OPTIONS } from '../events/shadows/iconShadows'

import { BANNER_SOIL, createBannerSoil, drawSoil, soilFrame } from './bannerSoil'

import type { BufferGeometry, DataTexture } from 'three'

/** A pause long enough for a change of size to be drawn. */
const LATER = ICON_SHADOW_OPTIONS.interval * 2

/**
 * A banner stand-in, one unit tall as the models are fitted, non-indexed as they are: a foot's disc on the ground, a
 * mast, a panel high up, and an indexed name's plane.
 * @param at - where its foot stands
 * @param size - its height in world units
 * @param foot - whether it has a foot's disc
 * @returns its group
 */
function standIn(at: [number, number, number] = [3, 0, 4], size = 1, foot = true): Group {
  const material = new MeshBasicMaterial()
  const mast = new Mesh(new BoxGeometry(0.02, 1, 0.02).toNonIndexed(), material)
  mast.position.y = 0.5
  const panel = new Mesh(new BoxGeometry(0.5, 0.2, 0.04).toNonIndexed(), material)
  panel.position.y = 0.8
  const board = new Mesh(new PlaneGeometry(0.5, 0.2), material)
  const banner = new Group().add(mast, panel, board)
  if (foot) {
    const disc = new Mesh(new CylinderGeometry(0.06, 0.06, 0.02, 14).toNonIndexed(), material)
    disc.position.y = 0.01
    banner.add(disc)
  }
  banner.position.set(...at)
  banner.scale.setScalar(size)
  banner.updateWorldMatrix(true, true)
  return banner
}

/**
 * The soil's grid and texture.
 * @param soil - the soil
 * @returns its grid's geometry and its tile's texture
 */
function parts(soil: ReturnType<typeof createBannerSoil>): {
  grid: BufferGeometry
  material: MeshBasicMaterial
  texture: DataTexture
} {
  const mesh = soil.object.children[0] as Mesh<BufferGeometry, MeshBasicMaterial>
  return { grid: mesh.geometry, material: mesh.material, texture: mesh.material.map as DataTexture }
}

/**
 * The grid's extent east.
 * @param grid - the grid
 * @returns its least and greatest `x`
 */
function eastward(grid: BufferGeometry): [number, number] {
  const position = grid.getAttribute('position')
  let low = Number.POSITIVE_INFINITY
  let high = Number.NEGATIVE_INFINITY
  for (let k = 0; k < position.count; k++) {
    low = Math.min(low, position.getX(k))
    high = Math.max(high, position.getX(k))
  }
  return [low, high]
}

/**
 * How much soil a coverage holds.
 * @param coverage - the coverage, 0 to 1
 * @returns its sum
 */
function amount(coverage: Float32Array): number {
  return coverage.reduce((sum, value) => sum + value, 0)
}

describe('createBannerSoil', () => {
  describe('happy path', () => {
    it('is hidden until a banner shows, then soils the ground about its foot', () => {
      const soil = createBannerSoil(() => 0)
      expect(soil.object.visible).toBe(false)
      soil.follow(standIn(), 0)
      expect(soil.object.visible).toBe(true)
      const { grid, texture } = parts(soil)
      const [low, high] = eastward(grid)
      expect(low).toBeLessThan(3)
      expect(high).toBeGreaterThan(3)
      expect(Array.from(texture.image.data as Uint8Array).some((value) => value > 0)).toBe(true)
    })
  })

  describe('variants', () => {
    it('is laid again at once where the banner moves', () => {
      const soil = createBannerSoil(() => 0)
      soil.follow(standIn([3, 0, 4]), 0)
      soil.follow(standIn([30, 0, 4]), 0.001)
      const [low, high] = eastward(parts(soil).grid)
      expect(low).toBeLessThan(30)
      expect(high).toBeGreaterThan(30)
    })

    it('is not drawn again while the banner stands where it is', () => {
      const soil = createBannerSoil(() => 0)
      const banner = standIn()
      soil.follow(banner, 0)
      const { texture } = parts(soil)
      const drawn = texture.version
      soil.follow(banner, LATER)
      soil.follow(banner, LATER * 10)
      expect(texture.version).toBe(drawn)
    })

    it('is framed again for the banner’s size once the zoom changed it, at the icons’ pace', () => {
      const soil = createBannerSoil(() => 0)
      const banner = standIn([3, 0, 4], 1)
      soil.follow(banner, 0)
      const small = eastward(parts(soil).grid)
      banner.scale.setScalar(4)
      soil.follow(banner, ICON_SHADOW_OPTIONS.interval / 2)
      expect(eastward(parts(soil).grid)).toEqual(small)
      soil.follow(banner, LATER)
      const large = eastward(parts(soil).grid)
      expect(large[1] - large[0]).toBeGreaterThan(small[1] - small[0])
    })

    it('rests on the relief as it is exaggerated', () => {
      const soil = createBannerSoil(() => 0.5)
      soil.follow(standIn(), 0)
      soil.setReliefScale(2)
      expect(parts(soil).grid.getAttribute('position').getY(0)).toBe(1)
    })

    it('hides when no banner shows', () => {
      const soil = createBannerSoil(() => 0)
      soil.follow(standIn(), 0)
      soil.follow(null, LATER)
      expect(soil.object.visible).toBe(false)
    })
  })

  // L3: N/A — the soil lies under whatever banner it is handed; what cannot be shown is refused before it.
  // L4: N/A — no value from outside but the banner's group and the relief's height, both the map's own.

  describe('edge cases', () => {
    it('frees its grid, its material and its texture, and leaves the scene, on dispose', () => {
      const scene = new Scene()
      const soil = createBannerSoil(() => 0)
      scene.add(soil.object)
      soil.follow(standIn(), 0)
      const { grid, material, texture } = parts(soil)
      const freed: string[] = []
      grid.addEventListener('dispose', () => freed.push('grid'))
      material.addEventListener('dispose', () => freed.push('material'))
      texture.addEventListener('dispose', () => freed.push('texture'))
      soil.dispose()
      expect(freed.sort()).toEqual(['grid', 'material', 'texture'])
      expect(scene.children).toHaveLength(0)
    })
  })
})

describe('drawSoil', () => {
  const foot = { x: 3, y: 0, z: 4, size: 1 }

  it('soils the ground about the foot only — nothing of the mast or the panel above it', () => {
    const withFoot = amount(drawSoil(standIn(), foot, soilFrame(1)))
    const footless = amount(drawSoil(standIn([3, 0, 4], 1, false), foot, soilFrame(1)))
    expect(withFoot).toBeGreaterThan(0)
    // Without its foot's disc, the mast's thin box is all that stands within the foot's height.
    expect(footless).toBeLessThan(withFoot / 4)
  })

  it('never darkens the ground past the monuments’ darkest', () => {
    const coverage = drawSoil(standIn(), foot, soilFrame(1))
    expect(Math.max(...coverage)).toBeLessThanOrEqual(BANNER_SOIL.darkness)
  })
})

describe('soilFrame', () => {
  it('is a square about the foot, growing with the banner', () => {
    const frame = soilFrame(2)
    expect(frame.sMin).toBe(-frame.sMax)
    expect(frame.tHalf).toBe(frame.sMax)
    expect(soilFrame(4).sMax).toBeCloseTo(frame.sMax * 2)
  })
})
