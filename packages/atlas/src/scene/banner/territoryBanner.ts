/**
 * The territory's banner on the map (ATLAS-611): one banner at a time, standing on the ground of the territory the
 * reader points at, in its colour, its name on its panel, at its degree's size. **It faces the camera and stays
 * upright** (the dev, 2026-12-01: *"facing the camera while staying vertically upright — careful"*): turned about its
 * own upright only, never tilted toward a camera looking down. **Its size is held on screen** — a height in pixels at
 * the empire's degree, the others smaller by their degree's share — to be tuned once seen on the map.
 *
 * Drawn in the overlay, over the whole map, under its own lights (`mapBannerLayer`, `app/viewport.drawOver`).
 * Each finial's banner is built the first time it is shown, then kept: a show only swaps the model, colours its cloth
 * and writes the name — at its degree's size (`BANNER_SIZES`), with its rank's finial (`meshes/finials`).
 */

import { Group, Matrix4, Mesh, MeshStandardMaterial, PlaneGeometry } from 'three'

import { iconOf } from '../events/icons/meshes/eventIcons'
import { buildModel } from '../events/icons/meshes/iconModel'
import { EVENT_ICON_PALETTE } from '../events/icons/palette'
import { EVENT_RENDER_ORDER } from '../events/markers'

import {
  BANNER_SIZES,
  MAST_HEIGHT,
  MAST_SHARE,
  PANEL,
  bannerMotions,
  bannerParts,
  builtHeight,
  panelPlacement,
} from './bannerModel'
import { NAME_LETTER_PX, TITLE_LETTER_PX, drawNameBoard } from './nameBoard'

import type { PanelGrowth } from './bannerModel'
import type { FinialName } from './meshes/finials'
import type { LetterSizes, MakeCanvas } from './nameBoard'
import type { EventIcon } from '../events/icons/meshes/eventIcons'
import type { IconModel } from '../events/icons/meshes/iconModel'
import type { Part } from '../events/icons/meshes/parts'
import type { WorldPoint } from '../relief/drapeProjection'
import type { BannerDegree, BannerLines } from '@europe-historical-atlas/core/data/bannerName'
import type { CanvasTexture, Vector3 } from 'three'

/**
 * How tall the empire's banner stands on screen, in pixels — the first value, to tune once seen on the map (the dev,
 * 2026-12-01: *"we'll set the size once it is shown"*).
 */
export const BANNER_SCREEN_HEIGHT = 150

/**
 * The banner's draw order among the overlay's pieces. Over the map it is drawn whatever its order: the overlay is drawn
 * after the map, its depth cleared (`app/viewport.drawOver`).
 */
export const BANNER_RENDER_ORDER = EVENT_RENDER_ORDER + 1

/** What a banner shows. */
export interface ShownBanner {
  /** Its degree, by the rank's score: its size. */
  readonly degree: BannerDegree
  /** Its finial, the rank's (`meshes/finials.finialOf`): its model. */
  readonly finial: FinialName
  /** Its cloth's colour: the territory's on the map, as a CSS colour. */
  readonly colour: string
  /** Its name, laid in its lines. */
  readonly name: BannerLines
  /** Where it stands: the territory's centre on the relief, before the exaggeration. */
  readonly ground: WorldPoint
}

/** What the banner is built with. */
export interface TerritoryBannerDeps {
  /** Where the panel's canvas comes from. */
  readonly makeCanvas: MakeCanvas
  /**
   * How many device pixels a CSS pixel is on the screen, read at each banner shown — the name is drawn at the panel's
   * size in device pixels.
   * @returns the ratio — the page's `devicePixelRatio`, or a test's
   */
  readonly pixelRatio: () => number
  /** How tall the empire's banner stands on screen, in pixels; {@link BANNER_SCREEN_HEIGHT} when left out. */
  readonly screenHeight?: number
}

/** The banner, as the map's layers hold it. */
export interface TerritoryBanner {
  /** The group to add to the scene. */
  readonly object: Group
  /**
   * Show a banner, in place of the one shown.
   * @param banner - what it shows and where
   */
  show: (banner: ShownBanner) => void
  /** Hide the banner. */
  hide: () => void
  /**
   * Build a finial's banner ahead of its first show, so a hover never waits for it.
   * @param finial - the finial
   */
  prepare: (finial: FinialName) => void
  /**
   * Follow the relief's exaggeration: the banner stands on the ground as it is drawn.
   * @param scale - the relief's `scale.y`
   */
  setReliefScale: (scale: number) => void
  /**
   * Hold the banner's size on screen.
   * @param pixelsPerUnit - screen pixels per world unit where the camera looks
   */
  setZoom: (pixelsPerUnit: number) => void
  /**
   * Turn the banner toward the camera about its upright, and float its cloth.
   * @param camera - where the camera stands
   * @param camera.position - its position in the world
   * @param seconds - the time since the map started
   */
  faceCamera: (camera: { readonly position: Vector3 }, seconds: number) => void
  /** Free every model, texture and material. */
  dispose: () => void
}

/** One finial's banner, built: the icon, its model's pieces, and the panel the name is laid on. */
interface BuiltModel {
  /** The icon: the model's meshes in a group. */
  readonly icon: EventIcon
  /** The model, whose cloth's pieces are coloured at each show. */
  readonly model: IconModel
  /** The name's plane, just before the panel. */
  readonly board: Mesh<PlaneGeometry, MeshStandardMaterial>
  /** The panel's height as a share of the banner's: the model's fit times its height in build units. */
  readonly boardShare: number
  /** How much its panel has grown to hold the name shown, read by its motions (`bannerModel.bannerMotions`). */
  readonly growth: PanelGrowth
  /** The model's fit: a build unit's length in the banner's own units. */
  readonly scale: number
  /**
   * What its size is multiplied by so its mast stands at its degree's height, whatever its finial (the dev, 2026-12-01:
   * a longer stem and a bigger cross shrank the panel, the model being fitted to its whole height).
   */
  readonly mastShare: number
}

/**
 * Build one finial's banner, its name's plane laid on its panel.
 * @param finial - the finial
 * @param partsOf - a finial's banner, its parts
 * @returns it, standing at the origin, one unit tall
 */
function buildFinialModel(finial: FinialName, partsOf: (finial: FinialName) => Part[]): BuiltModel {
  const parts = partsOf(finial)
  const built = builtHeight(parts)
  const growth: PanelGrowth = { tall: 1, wide: 1 }
  const model = buildModel(`banner ${finial}`, parts, bannerMotions(growth), EVENT_ICON_PALETTE)
  const icon = iconOf(model)
  // The fit brought the built height to one unit: the name's plane is laid at the same scale, just before the panel.
  const scale = model.reach.tall / built
  const board = new Mesh(
    new PlaneGeometry(PANEL.width * scale, PANEL.height * scale),
    new MeshStandardMaterial({ transparent: true, roughness: 0.9 })
  )
  icon.object.add(board)
  const mastShare = MAST_SHARE / (MAST_HEIGHT * scale)
  const made = { icon, model, board, growth, scale, mastShare, boardShare: PANEL.height * scale }
  growBoard(made, { tall: 1, wide: 1 })
  return made
}

/**
 * Grow a banner's panel to hold its name: the panel and the head by their motions, at the next frame; the name's plane
 * at once, laid on the panel's face as it has grown.
 * @param model - the banner built
 * @param growth - how the panel grows
 */
function growBoard(
  model: Pick<BuiltModel, 'board' | 'growth' | 'scale'>,
  growth: PanelGrowth
): void {
  model.growth.tall = growth.tall
  model.growth.wide = growth.wide
  const middle = panelPlacement(growth, 'face', new Matrix4()).elements[13]
  model.board.scale.set(growth.wide, growth.wide * growth.tall, 1)
  model.board.position.set(
    0,
    middle * model.scale,
    ((growth.wide * PANEL.depth) / 2 + 0.002) * model.scale
  )
}

/** The finials' banners, each built the first time it is shown. */
interface ModelShelf {
  /**
   * A finial's banner, built if it is not yet.
   * @param finial - the finial
   * @returns its model
   */
  get: (finial: FinialName) => BuiltModel
  /** Free every model built. */
  dispose: () => void
}

/**
 * The shelf of the finials' banners.
 * @param partsOf - a finial's banner, its parts
 * @returns it, empty
 */
function modelShelf(partsOf: (finial: FinialName) => Part[]): ModelShelf {
  const built = new Map<FinialName, BuiltModel>()
  return {
    get(finial): BuiltModel {
      const known = built.get(finial)
      if (known !== undefined) return known
      const made = buildFinialModel(finial, partsOf)
      built.set(finial, made)
      return made
    },
    dispose(): void {
      for (const { icon, board } of built.values()) {
        icon.dispose()
        board.geometry.dispose()
        board.material.dispose()
      }
      built.clear()
    },
  }
}

/**
 * Dress a finial's banner for a territory: its cloth in the territory's colour, its name written at the panel's size on
 * screen — the banner's height is held on screen, so that size is its degree's, whatever the zoom.
 * @param model - the banner built
 * @param banner - what it shows
 * @param page - where the panel's canvas comes from, and the panel's height on screen
 * @param page.makeCanvas - the canvas's maker
 * @param page.pixels - the panel's height on screen, in device pixels
 * @param page.letters - the letters' sizes on screen, in device pixels
 * @returns the name's texture, for the caller to free when it is replaced — its panel grown to hold it
 */
function dress(
  model: BuiltModel,
  banner: ShownBanner,
  page: { makeCanvas: MakeCanvas; pixels: number; letters: LetterSizes }
): CanvasTexture {
  for (const piece of model.model.pieces) {
    if (piece.colour === 'cloth') piece.material.color.set(banner.colour)
  }
  const { texture, growth } = drawNameBoard(banner.name, page.makeCanvas, page.pixels, page.letters)
  growBoard(model, growth)
  model.board.material.map = texture
  model.board.material.needsUpdate = true
  return texture
}

/**
 * Stand a banner on its ground at its size.
 * @param object - the banner's group
 * @param shown - where it stands and its degree's share of the size
 * @param shown.ground - its point on the relief, before the exaggeration
 * @param shown.size - its degree's share of the empire's height
 * @param scale - the relief's exaggeration, and the empire's height in world units at this zoom
 * @param scale.reliefScale - the relief's `scale.y`
 * @param scale.height - the empire's banner's height, in world units
 */
function standOn(
  object: Group,
  shown: { ground: WorldPoint; size: number },
  scale: { reliefScale: number; height: number }
): void {
  const [x, y, z] = shown.ground
  object.position.set(x, y * scale.reliefScale, z)
  object.scale.setScalar(scale.height * shown.size)
}

/**
 * The turn about the upright that faces a point from another, seen from above.
 * @param from - where the banner stands
 * @param from.x - its east
 * @param from.z - its south
 * @param to - where the camera stands
 * @param to.x - its east
 * @param to.z - its south
 * @returns the turn, in radians
 */
export function yawToward(from: { x: number; z: number }, to: { x: number; z: number }): number {
  return Math.atan2(to.x - from.x, to.z - from.z)
}

/** The banner shown: its model, its share of the size, its ground, its name's texture. */
interface ShownModel {
  /** The finial's banner, built. */
  readonly model: BuiltModel
  /** Its degree's share of the empire's height. */
  readonly size: number
  /** Its point on the relief, before the exaggeration. */
  readonly ground: WorldPoint
  /** The name written, freed when replaced. */
  readonly texture: CanvasTexture
}

/**
 * The group the banner's model stands in: hidden until a banner is shown, drawn after the event markers.
 * @returns it, empty
 */
function bannerGroup(): Group {
  const object = new Group()
  object.visible = false
  object.renderOrder = BANNER_RENDER_ORDER
  return object
}

/**
 * Where and at what size the name is written: the panel's height and the letters' sizes on screen, in device pixels.
 * @param deps - where the canvas comes from, and the screen's density
 * @param panel - the panel's height on screen, in CSS pixels
 * @returns the page the name is written on
 */
function pageOf(
  deps: Pick<TerritoryBannerDeps, 'makeCanvas' | 'pixelRatio'>,
  panel: number
): { makeCanvas: MakeCanvas; pixels: number; letters: LetterSizes } {
  const ratio = deps.pixelRatio()
  return {
    makeCanvas: deps.makeCanvas,
    pixels: panel * ratio,
    letters: { name: NAME_LETTER_PX * ratio, title: TITLE_LETTER_PX * ratio },
  }
}

/**
 * Build the banner, hidden until shown.
 * @param deps - where its canvas comes from, its size on screen
 * @returns the banner
 */
export function createTerritoryBanner(deps: TerritoryBannerDeps): TerritoryBanner {
  const screenHeight = deps.screenHeight ?? BANNER_SCREEN_HEIGHT
  const object = bannerGroup()
  const shelf = modelShelf(bannerParts)
  let shown: ShownModel | null = null
  let reliefScale = 1
  let pixelsPerUnit = 1

  /** Stand the shown banner on its ground at its size. */
  const pose = (): void => {
    if (shown !== null)
      standOn(object, shown, { reliefScale, height: screenHeight / pixelsPerUnit })
  }

  return {
    object,
    show(banner): void {
      const model = shelf.get(banner.finial)
      object.clear()
      object.add(model.icon.object)
      // The degree's size given to the mast, not to the whole: a finial taller or shorter shrinks nothing under it.
      const size = BANNER_SIZES[banner.degree] * model.mastShare
      const texture = dress(model, banner, pageOf(deps, screenHeight * size * model.boardShare))
      shown?.texture.dispose()
      shown = { model, size, ground: banner.ground, texture }
      object.visible = true
      pose()
    },
    hide(): void {
      object.visible = false
    },
    prepare: (finial) => void shelf.get(finial),
    setReliefScale(scale): void {
      reliefScale = scale
      pose()
    },
    setZoom(perUnit): void {
      pixelsPerUnit = perUnit
      pose()
    },
    faceCamera(camera, seconds): void {
      if (!object.visible || shown === null) return
      // About the upright only: the angle of the camera seen from above, never its height.
      object.rotation.set(0, yawToward(object.position, camera.position), 0)
      shown.model.icon.animate(seconds)
    },
    dispose(): void {
      object.clear()
      shown?.texture.dispose()
      shown = null
      shelf.dispose()
    },
  }
}
