import { Mesh, Vector3 } from 'three'
import { describe, expect, it } from 'vitest'

import { createTerritoryBanner, yawToward } from './territoryBanner'
import { recordingCanvas } from './testing/recordingCanvas'

import type { ShownBanner } from './territoryBanner'
import type { MeshStandardMaterial, PlaneGeometry } from 'three'

/** A county's banner, the lightest model to build. */
const COUNTY: ShownBanner = {
  degree: 3,
  finial: 'smallCrownRing',
  colour: '#0768f0',
  name: { lines: ['County of', 'Toulouse'], titled: true },
  ground: [1, 0.5, 2],
}

/**
 * A banner with a recording canvas, its empire 400 pixels tall — a county's panel wide enough for « COUNTY OF » on one
 * line at the letters' fixed size.
 * @param ratio - device pixels per CSS pixel: a high-density screen's 2 unless a test says otherwise
 * @returns it, and the texts written
 */
function setup(ratio = 2): {
  banner: ReturnType<typeof createTerritoryBanner>
  written: ReturnType<typeof recordingCanvas>['written']
} {
  const { makeCanvas, written } = recordingCanvas()
  const banner = createTerritoryBanner({ makeCanvas, pixelRatio: () => ratio, screenHeight: 400 })
  return { banner, written }
}

/**
 * The name's plane of the banner shown.
 * @param banner - the banner
 * @returns its plane's height in the model, how much it is grown, and the height of the canvas its name was written on
 */
function board(banner: ReturnType<typeof createTerritoryBanner>): {
  plane: number
  grown: number
  canvas: number
} {
  const found: { plane: number; grown: number; canvas: number }[] = []
  banner.object.traverse((child) => {
    if (!(child instanceof Mesh)) return
    const map = (child.material as MeshStandardMaterial).map
    if (map === null) return
    const plane = (child.geometry as PlaneGeometry).parameters.height
    found.push({ plane, grown: child.scale.y, canvas: (map.image as { height: number }).height })
  })
  const [written] = found
  if (written === undefined) throw new Error('no name written')
  return written
}

/**
 * The materials of the shown model's meshes.
 * @param banner - the banner
 * @returns every mesh's material
 */
function materials(banner: ReturnType<typeof createTerritoryBanner>): MeshStandardMaterial[] {
  const found: MeshStandardMaterial[] = []
  banner.object.traverse((child) => {
    if (child instanceof Mesh) found.push(child.material as MeshStandardMaterial)
  })
  return found
}

describe('createTerritoryBanner', () => {
  describe('happy path', () => {
    it('is hidden until shown, then stands on its ground with its name written', () => {
      const { banner, written } = setup()
      expect(banner.object.visible).toBe(false)
      banner.show(COUNTY)
      expect(banner.object.visible).toBe(true)
      expect(banner.object.position.toArray()).toEqual([1, 0.5, 2])
      expect(written.map(({ text }) => text)).toEqual(['COUNTY OF', 'Toulouse'])
    })

    it('dresses its cloth in the territory’s colour', () => {
      const { banner } = setup()
      banner.show(COUNTY)
      const colours = materials(banner).map((material) => material.color.getHexString())
      expect(colours).toContain('0768f0')
    })
  })

  describe('variants', () => {
    it('holds its size on screen: smaller in the world as the zoom comes in', () => {
      const { banner } = setup()
      banner.show(COUNTY)
      banner.setZoom(50)
      const far = banner.object.scale.y
      banner.setZoom(200)
      expect(banner.object.scale.y).toBeCloseTo(far / 4)
    })

    it('stands on the relief as it is exaggerated', () => {
      const { banner } = setup()
      banner.show(COUNTY)
      banner.setReliefScale(2)
      expect(banner.object.position.y).toBe(1)
    })

    it('stands smaller at a lower degree', () => {
      const { banner } = setup()
      banner.setZoom(100)
      banner.show({ ...COUNTY, degree: 2 })
      const low = banner.object.scale.y
      banner.show(COUNTY)
      expect(low).toBeLessThan(banner.object.scale.y)
    })

    it('turns toward the camera about its upright only, never tilting', () => {
      const { banner } = setup()
      banner.show(COUNTY)
      banner.faceCamera({ position: new Vector3(1, 50, 12) }, 0)
      expect(banner.object.rotation.x).toBe(0)
      expect(banner.object.rotation.z).toBe(0)
      expect(banner.object.rotation.y).toBeCloseTo(0)
      banner.faceCamera({ position: new Vector3(11, 50, 2) }, 0)
      expect(banner.object.rotation.y).toBeCloseTo(Math.PI / 2)
    })

    it('shows one model at a time, the last asked', () => {
      const { banner } = setup()
      banner.show(COUNTY)
      banner.show({ ...COUNTY, degree: 2 })
      expect(banner.object.children).toHaveLength(1)
    })

    // The dev, 2026-12-01: a name drawn large and shrunk on the card read soft — it is drawn at its size on screen.
    it('writes its name at the panel’s height on screen, in device pixels', () => {
      const { banner } = setup()
      banner.show(COUNTY)
      const { plane, grown, canvas } = board(banner)
      // A world unit is a pixel here (no zoom set): the plane's height on screen as it has grown to hold the name, at a
      // density of two — to a pixel, the panel's own height being rounded first.
      expect(Math.abs(canvas - plane * grown * banner.object.scale.y * 2)).toBeLessThanOrEqual(1)
    })

    it('writes its name half as tall on a screen of half the density', () => {
      const dense = setup(2).banner
      const plain = setup(1).banner
      dense.show(COUNTY)
      plain.show(COUNTY)
      // Each rounded to a whole pixel: half, to a pixel.
      expect(Math.abs(board(plain).canvas - board(dense).canvas / 2)).toBeLessThanOrEqual(1)
    })
  })

  // L3: N/A — the banner shows what it is handed; what cannot be shown is refused before it (`bannerHover`).
  // L4: N/A — no value from outside but the banner shown; a canvas without context throws (`nameBoard`).

  describe('edge cases', () => {
    it('hides, and turns nothing while hidden', () => {
      const { banner } = setup()
      banner.show(COUNTY)
      banner.hide()
      banner.faceCamera({ position: new Vector3(11, 50, 2) }, 0)
      expect(banner.object.visible).toBe(false)
      expect(banner.object.rotation.y).toBe(0)
    })

    it('frees the name written when another replaces it, and everything on dispose', () => {
      const { banner } = setup()
      banner.show(COUNTY)
      const first = materials(banner).find((material) => material.map !== null)?.map
      let freed = 0
      first?.addEventListener('dispose', () => {
        freed += 1
      })
      banner.show({ ...COUNTY, name: { lines: ['Alania'], titled: false } })
      expect(freed).toBe(1)
      banner.dispose()
      expect(banner.object.children).toHaveLength(0)
    })
  })
})

describe('yawToward', () => {
  it('faces south toward a camera due south, east toward one due east', () => {
    expect(yawToward({ x: 0, z: 0 }, { x: 0, z: 5 })).toBe(0)
    expect(yawToward({ x: 0, z: 0 }, { x: 5, z: 0 })).toBeCloseTo(Math.PI / 2)
  })
})
