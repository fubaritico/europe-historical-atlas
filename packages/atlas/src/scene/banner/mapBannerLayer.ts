/**
 * The territory's banner as one of the map's layers (ATLAS-611): the banner itself (`territoryBanner`) and what the
 * pointer asks of it (`bannerHover`), wired to the year on screen (`bannerYear`), its models and centres prepared ahead
 * (`warmUp`). **It places itself and leaves by itself**: the banner and its lights on the overlay, drawn over the map
 * (`app/viewport.drawOver`), its darkened ground on the map's scene, where it lies on the relief.
 *
 * A year read from the per-century payloads has no homage and no registry: it shows no banner.
 */

import { Group } from 'three'

import { createIconLights } from '../events/icons/light/lighting'
import { groundAtFrom } from '../events/shadows/groundAt'

import { createBannerHover } from './bannerHover'
import { createBannerSoil } from './bannerSoil'
import { describerOf, yearReader } from './bannerYear'
import { BANNER_LIGHTING } from './settings'
import { createTerritoryBanner } from './territoryBanner'
import { warmUp } from './warmUp'

import type { BannerHover } from './bannerHover'
import type { BannerYearSources, ReadYear } from './bannerYear'
import type { MakeCanvas } from './nameBoard'
import type { TerritoryBanner } from './territoryBanner'
import type { Idle } from './warmUp'
import type { CameraPose } from '../events/markers'
import type { DrapeProjection } from '../relief/drapeProjection'
import type { UvPoint } from '@europe-historical-atlas/core/data/coastlineSource'
import type { RegionSet } from '@europe-historical-atlas/core/data/regionSource'
import type { Locale } from '@europe-historical-atlas/core/i18n/locale'
import type { Object3D } from 'three'

/** The banner's layer, as the map's layers hold it. */
export interface BannerLayer extends Omit<
  TerritoryBanner,
  'show' | 'hide' | 'prepare' | 'faceCamera'
> {
  /**
   * Turn the lights with the camera, and the banner toward it about its upright.
   * @param camera - where the camera stands and how it is turned
   * @param seconds - the time since the map started
   */
  faceCamera: (camera: CameraPose, seconds: number) => void
  /**
   * The pointer rests on a point, or has left the land.
   * @param point - the point in grid coordinates, or `null`
   */
  point: (point: UvPoint | null) => void
  /**
   * The level of homage this frame shows.
   * @param detail - the display level, continuous
   */
  setDetail: (detail: number) => void
  /**
   * Whether the level of detail raises banners — from level 2 on (`detail/detailLevels`).
   * @param raised - `true` where the level shows banners
   */
  setRaised: (raised: boolean) => void
}

/** What the layer reads. */
export interface BannerLayerDeps {
  /** The map's sources: the year on screen, its colours, the grid, the contribution's territories. */
  readonly sources: BannerYearSources
  /** The page's language, the territory's name written in it (ATLAS-448). */
  readonly locale: Locale
  /** Where a grid point stands on the relief. */
  readonly projection: Pick<DrapeProjection, 'draped' | 'toWorld'>
  /** Where the panel's canvas comes from. */
  readonly makeCanvas: MakeCanvas
  /**
   * How many device pixels a CSS pixel is on the screen.
   * @returns the ratio
   */
  readonly pixelRatio: () => number
  /** Runs a piece of the warm-up when the page has time (`app/pageIdle`). */
  readonly idle: Idle
  /** Where it stands: the overlay drawn over the map, for the banner; the map's scene, for its darkened ground. */
  readonly scenes: { readonly overlay: Object3D; readonly map: Object3D }
}

/**
 * The hover over the year on screen, showing and hiding the banner — and its group with its lights, so the overlay's
 * pass is skipped while none shows.
 * @param deps - the layer's reads
 * @param year - the year's reading
 * @param shown - the banner, and the group it stands in with its lights
 * @param shown.banner - the banner
 * @param shown.object - its group
 * @returns the hover
 */
function hoverOver(
  deps: BannerLayerDeps,
  year: () => ReadYear | null,
  shown: { banner: TerritoryBanner; object: Group }
): BannerHover {
  const { banner, object } = shown
  return createBannerHover({
    locator: () => year()?.locator ?? null,
    describe: describerOf(deps.sources, year, deps.locale),
    ground: ({ u, v }) => deps.projection.draped(u, v),
    banner: {
      show: (what) => {
        banner.show(what)
        object.visible = true
      },
      hide: () => {
        banner.hide()
        object.visible = false
      },
    },
    warn: (message) => {
      console.warn(message)
    },
  })
}

/**
 * Build the banner's layer and place it on its two scenes.
 * @param deps - the sources, the relief, the canvas, the idle moments, the scenes
 * @returns the layer, its banner hidden until the pointer rests on a territory; its `dispose` takes it off both scenes
 */
export function createBannerLayer(deps: BannerLayerDeps): BannerLayer {
  const banner = createTerritoryBanner({ makeCanvas: deps.makeCanvas, pixelRatio: deps.pixelRatio })
  // The banner and its lights, held apart: the lights turn with the camera, the banner about its upright. Shown only
  // with the banner, so the overlay's pass is skipped while none shows.
  const lights = createIconLights(BANNER_LIGHTING)
  const object = new Group().add(lights, banner.object)
  object.visible = false
  let disposed = false
  let current: RegionSet | null = null
  const year = yearReader(deps.sources, (read, regions) => {
    current = regions
    warmUp(
      banner,
      { read, regions },
      { idle: deps.idle, wanted: () => !disposed && current === regions }
    )
  })
  const hover = hoverOver(deps, year, { banner, object })
  const soil = createBannerSoil(groundAtFrom(deps.projection))
  deps.scenes.overlay.add(object)
  deps.scenes.map.add(soil.object)
  return {
    object,
    point: hover.point,
    setReliefScale: (scale) => {
      banner.setReliefScale(scale)
      soil.setReliefScale(scale)
    },
    setZoom: banner.setZoom,
    faceCamera: (camera, seconds) => {
      lights.quaternion.copy(camera.quaternion)
      banner.faceCamera(camera, seconds)
      // After the banner is posed: its ground is soiled where it stands.
      soil.follow(object.visible ? banner.object : null, seconds)
    },
    setDetail: (detail) => {
      hover.setDetail(detail)
    },
    setRaised: hover.setRaised,
    dispose: () => {
      disposed = true
      banner.dispose()
      soil.dispose()
      object.removeFromParent()
    },
  }
}
