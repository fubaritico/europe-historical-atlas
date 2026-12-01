/**
 * The territory's banner's soiled ground (ATLAS-611, the dev, 2026-12-01: « comme pour les monuments … l'espèce de petit
 * effet sur le sol »): the ground darkened, blotched and grainy about the banner's foot, so it reads as planted — the
 * cathedral's, the grave's and the oriflamme's soil (`events/shadows/soil`). **No cast shadow**: one was tried the same
 * day and taken off, its subject kept on a ticket of its own (ATLAS-612).
 *
 * The foot's own footprint — the pieces standing within the foot's height, dropped straight down — spread and soiled,
 * drawn into one tile and laid on the relief by a grid that follows it. **On the map, not over it**: the banner stands in
 * the overlay, drawn over everything; its ground lies in the map's scene, on the relief.
 *
 * The foot neither turns nor sways in a way the ground would show, so the tile is drawn when the banner moves to another
 * territory — at once — or when the zoom changes its size — at the icons' pace — and never between.
 */

import { Mesh, Vector3 } from 'three'

import {
  GROUND_SHADOW_OPTIONS,
  WHOLE_TEXTURE,
  restOnRelief,
  shadowGrids,
  shadowMesh,
} from '../events/shadows/groundShadows'
import { ICON_SHADOW_OPTIONS, tileSheet, writeTile } from '../events/shadows/iconShadows'
import { SHADOW_SUN, shadowDirection, sunFall } from '../events/shadows/shadowFootprint'
import { fillTriangle, framePixel, groundPoint } from '../events/shadows/silhouette'
import { SOIL_OPACITY, soiled } from '../events/shadows/soil'

import type { GroundAt } from '../events/shadows/groundShadows'
import type { ShadowFrame } from '../events/shadows/shadowAlpha'
import type { SilhouetteGround } from '../events/shadows/silhouette'
import type { BufferGeometry, DataTexture, Group, MeshBasicMaterial, Object3D } from 'three'

/** How the banner's ground is soiled — first values, to tune on sight. */
export const BANNER_SOIL = {
  /** How dark, 0 none to 1 the darkest: the monuments' (`ICON_SOIL`). */
  darkness: 1,
  /** How high above the ground a piece still counts as the foot, as a share of the banner's height: its two discs. */
  foot: 0.05,
  /** How far the soil spreads past the foot, as a share of the banner's height: small (« un petit effet »). */
  reach: 0.1,
  /** The tile's pixels, square: the soil is round about the foot. */
  tile: { along: 64, across: 64 },
  /** The grid it is laid on the relief with. */
  grid: { along: 16, across: 16 },
} as const

/** How much room the frame keeps about the foot, in reaches: the spread, then its soft end. */
const SOIL_ROOM = 2.2

/** How the soil's grid is laid: the icons' sun for its axis and their pull toward the camera, its own grid. */
const LAYING = { ...GROUND_SHADOW_OPTIONS, grid: BANNER_SOIL.grid }

/** The banner's soiled ground, as its layer drives it. */
export interface BannerSoil {
  /** What is added to the map's scene: the soil's grid, hidden while no banner shows. */
  readonly object: Group
  /**
   * Soil the ground under the banner as it stands now — laid again where it moved or as its size changed.
   * @param banner - the banner's group, posed for this frame, or `null` while none shows
   * @param seconds - the time since the map started
   */
  follow: (banner: Object3D | null, seconds: number) => void
  /**
   * The relief's exaggeration: the grid rests on it.
   * @param scale - the relief's `scale.y`
   */
  setReliefScale: (scale: number) => void
  /** Free the grid, its material and its texture. */
  dispose: () => void
}

/** Where the banner's foot stands, and how tall the banner is. */
export interface BannerFoot {
  /** The foot, scaled as the relief is. */
  readonly x: number
  /** Its height. */
  readonly y: number
  /** South. */
  readonly z: number
  /** The banner's height, in world units: its scale, the model fitted one unit tall. */
  readonly size: number
}

/**
 * The square the soil fits in, about the foot.
 * @param size - the banner's height, in world units
 * @returns the frame
 */
export function soilFrame(size: number): ShadowFrame {
  const room = size * (BANNER_SOIL.foot + BANNER_SOIL.reach * SOIL_ROOM)
  return { sMin: -room, sMax: room, tHalf: room }
}

/**
 * The banner's foot's footprint, soiled: every triangle standing within the foot's height dropped straight down and
 * filled, then spread, blotched and grained as the monuments' ground is.
 * @param banner - the banner's group, its world matrices up to date
 * @param foot - where it stands and how tall it is
 * @param frame - the square the tile covers
 * @returns the tile's coverage, 0 to 1, row by row
 */
export function drawSoil(banner: Object3D, foot: BannerFoot, frame: ShadowFrame): Float32Array {
  const { along: width, across: height } = BANNER_SOIL.tile
  const footprint = new Float32Array(width * height)
  const ground: SilhouetteGround = {
    x: foot.x,
    z: foot.z,
    y: foot.y,
    axis: shadowDirection(SHADOW_SUN),
    fall: sunFall(SHADOW_SUN),
  }
  const top = foot.y + foot.size * BANNER_SOIL.foot
  const points = [new Vector3(), new Vector3(), new Vector3()] as const
  const corners: [number, number, number, number, number, number] = [0, 0, 0, 0, 0, 0]
  banner.traverse((child) => {
    if (!(child instanceof Mesh)) return
    const geometry = child.geometry as BufferGeometry
    // The models are non-indexed; the name's plane, indexed, is high on the mast and no part of the foot.
    if (geometry.index !== null) return
    const positions = geometry.getAttribute('position')
    for (let k = 0; k + 2 < positions.count; k += 3) {
      points.forEach((point, corner) => {
        point.fromBufferAttribute(positions, k + corner).applyMatrix4(child.matrixWorld)
      })
      if (points.some((point) => point.y > top)) continue
      // Taken at the ground's own height, the light slides it nowhere: the triangle straight under itself.
      points.forEach((point, corner) => {
        const [s, t] = groundPoint(point.x, ground.y, point.z, ground)
        const [px, py] = framePixel(s, t, frame, width, height)
        corners[corner * 2] = px
        corners[corner * 2 + 1] = py
      })
      fillTriangle(footprint, width, height, corners)
    }
  })
  const spread = Math.round(((foot.size * BANNER_SOIL.reach) / (frame.sMax - frame.sMin)) * width)
  const nothingCast = new Float32Array(width * height)
  return soiled(nothingCast, footprint, width, height, {
    darkness: BANNER_SOIL.darkness,
    spread,
  })
}

/**
 * The soil's mesh on an empty grid, hidden: one tile's texture, the soil's darkness, the icons' pull toward the camera.
 * @param texture - the tile's texture
 * @param grid - the empty grid
 * @returns the mesh in its group, and its material
 */
function hiddenSoil(
  texture: DataTexture,
  grid: BufferGeometry
): { object: Group; material: MeshBasicMaterial; mesh: Mesh } {
  const { object, material } = shadowMesh(grid, texture, {
    opacity: SOIL_OPACITY,
    depthPull: GROUND_SHADOW_OPTIONS.depthPull,
  })
  object.visible = false
  return { object, material, mesh: object.children[0] as Mesh }
}

/**
 * Build the banner's soiled ground, hidden until a banner shows.
 * @param groundAt - the relief's height under any point, before the exaggeration
 * @returns the soil
 */
export function createBannerSoil(groundAt: GroundAt): BannerSoil {
  // 1. One tile; an empty grid until the first banner, laid then where it stands.
  const sheet = tileSheet(1, BANNER_SOIL.tile)
  let grid = shadowGrids([], groundAt, LAYING)
  const { object, material, mesh } = hiddenSoil(sheet.texture, grid.geometry)
  let laid: BannerFoot | null = null
  let reliefScale = 1
  let last = Number.NEGATIVE_INFINITY

  /**
   * 2. Lay the grid where the banner stands and soil it, framed for its size.
   * @param banner - the banner's group
   * @param foot - where it stands and how tall it is
   */
  const lay = (banner: Object3D, foot: BannerFoot): void => {
    const frame = soilFrame(foot.size)
    grid.geometry.dispose()
    grid = shadowGrids([{ x: foot.x, z: foot.z, frame, tile: WHOLE_TEXTURE }], groundAt, LAYING)
    mesh.geometry = grid.geometry
    restOnRelief(grid.geometry, grid.grounds, reliefScale)
    banner.updateWorldMatrix(true, true)
    writeTile(sheet, 0, drawSoil(banner, foot, frame), BANNER_SOIL.tile)
    sheet.texture.needsUpdate = true
    laid = foot
  }

  return {
    object,
    follow(banner, seconds): void {
      object.visible = banner !== null
      if (banner === null) return
      const { x, y, z } = banner.position
      const foot = { x, y, z, size: banner.scale.y }
      // Its height is left out: the exaggeration moves it at every zoom, and the grid follows that (`setReliefScale`).
      const moved = laid?.x !== x || laid.z !== z
      // Another territory: at once; a size the zoom changed: at the icons' pace; otherwise nothing changed under it.
      if (moved || (laid?.size !== foot.size && seconds - last >= ICON_SHADOW_OPTIONS.interval)) {
        last = seconds
        lay(banner, foot)
      }
    },
    setReliefScale(scale): void {
      reliefScale = scale
      restOnRelief(grid.geometry, grid.grounds, scale)
    },
    dispose(): void {
      grid.geometry.dispose()
      material.dispose()
      sheet.texture.dispose()
      object.removeFromParent()
    },
  }
}
