/**
 * The territory's banner as one of the map's layers (ATLAS-611): the banner itself (`territoryBanner`) and what the
 * pointer asks of it (`bannerHover`), wired to the year on screen. The year's territories are read from the polities
 * the Cartographer drew (`regionSet.authored`, as the general map shows them — the polities not shown folded into
 * their suzerain, CARTO-588) and their homage, and kept until the year changes; a territory's colour is the one the
 * fills paint it at the level shown (`tintLevels`), so the cloth is the colour the reader sees under the pointer.
 *
 * A year read from the per-century payloads has no homage and no registry: it shows no banner.
 */

import { Group } from 'three'

import { homageLevels } from '@europe-historical-atlas/core/data/homageLevels'
import { createTerritoryLocator } from '@europe-historical-atlas/core/data/territoryAt'

import { createIconLights } from '../events/icons/light/lighting'
import { groundAtFrom } from '../events/shadows/groundAt'

import { createBannerHover } from './bannerHover'
import { createBannerSoil } from './bannerSoil'
import { FINIALS } from './meshes/finials'
import { createTerritoryBanner } from './territoryBanner'

import type { BannerHover, DescribedTerritory } from './bannerHover'
import type { FinialName } from './meshes/finials'
import type { MakeCanvas } from './nameBoard'
import type { TerritoryBanner } from './territoryBanner'
import type { MapSources } from '../../sources/mapSources'
import type { IconLighting } from '../events/icons/light/lighting'
import type { CameraPose } from '../events/markers'
import type { DrapeProjection } from '../relief/drapeProjection'
import type { UvPoint } from '@europe-historical-atlas/core/data/coastlineSource'
import type { HomageLevels } from '@europe-historical-atlas/core/data/homageLevels'
import type { RegionSet } from '@europe-historical-atlas/core/data/regionSource'
import type { TerritoryLocator } from '@europe-historical-atlas/core/data/territoryAt'
import type { RgbColor } from '@europe-historical-atlas/core/utils/color'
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
  /** The banner's soiled ground on the map (`bannerSoil`): added to the map's scene, not to the overlay the banner stands in. */
  readonly soil: Object3D
}

/** What the layer reads. */
export interface BannerLayerDeps {
  /** The map's sources: the year on screen, its colours, the grid. */
  readonly sources: Pick<MapSources, 'regionSet' | 'tintLevels' | 'heightmap'>
  /** Where a grid point stands on the relief. */
  readonly projection: Pick<DrapeProjection, 'draped' | 'toWorld'>
  /** Where the panel's canvas comes from. */
  readonly makeCanvas: MakeCanvas
  /**
   * How many device pixels a CSS pixel is on the screen.
   * @returns the ratio
   */
  readonly pixelRatio: () => number
  /**
   * Run a piece of the warm-up when the page has time; the browser's idle callback when left out.
   * @param run - the piece
   */
  readonly idle?: (run: () => void) => void
}

/** The pieces of warm-up run in one idle moment, at most: each is a model or a centre, a few milliseconds at most. */
const WARM_PIECES = 4

/**
 * The page's idle moments: `requestIdleCallback` where the browser has it (Safari has not), else the next task.
 * @param run - what to run
 */
function whenIdle(run: () => void): void {
  const ask = (window as { requestIdleCallback?: (run: () => void) => number }).requestIdleCallback
  if (ask === undefined) window.setTimeout(run, 0)
  else ask.call(window, run)
}

/**
 * Prepare ahead what a hover would otherwise wait for (the dev, 2026-12-01: *"it must be immediate"*): every
 * finial's banner, up to 150 ms each the first time, and the centre of every territory at every level of the year,
 * 30 ms at most each and 0.8 s in all for 1100 — measured — in small pieces when the page is idle.
 * @param banner - the banner, whose models are built
 * @param year - the year's reading and its regions
 * @param year.read - its territories and homage
 * @param year.regions - its regions, whose polities are the territories to centre
 * @param run - the scheduler, and whether the warm-up is still wanted
 * @param run.idle - runs a piece when the page has time
 * @param run.wanted - `false` once the layer is gone or another year is read
 */
function warmUp(
  banner: Pick<TerritoryBanner, 'prepare'>,
  year: { read: ReadYear; regions: RegionSet },
  run: { idle: (piece: () => void) => void; wanted: () => boolean }
): void {
  const { locator, homage } = year.read
  const pieces: (() => void)[] = (Object.keys(FINIALS) as FinialName[]).map((finial) => () => {
    banner.prepare(finial)
  })
  for (let level = 0; level <= homage.deepest; level++) {
    const shown = new Set(
      year.regions.regions.flatMap(({ polityId }) =>
        polityId === undefined ? [] : [homage.ancestorAt(polityId, level)]
      )
    )
    for (const id of shown) pieces.push(() => locator.centreOf(id, level))
  }
  const next = (): void => {
    if (!run.wanted()) return
    for (const piece of pieces.splice(0, WARM_PIECES)) piece()
    if (pieces.length > 0) run.idle(next)
  }
  run.idle(next)
}

/**
 * A colour as CSS.
 * @param colour - the colour, channels `0..255`
 * @param colour.r
 * @param colour.g
 * @param colour.b
 * @returns it as `rgb(…)`
 */
function cssOf({ r, g, b }: RgbColor): string {
  return `rgb(${String(Math.round(r))}, ${String(Math.round(g))}, ${String(Math.round(b))})`
}

/** The territories of a year and its homage, as the banner reads them. */
interface ReadYear {
  /** Its territories. */
  readonly locator: TerritoryLocator
  /** Its homage. */
  readonly homage: HomageLevels
}

/**
 * The year on screen, read once per region set: a new year, a new reading.
 * @param sources - the map's sources
 * @param onRead - told each new reading, to warm it up
 * @returns the reader: the year's territories and homage, or `null` before a year, or for a year with no registry
 */
function yearReader(
  sources: BannerLayerDeps['sources'],
  onRead: (read: ReadYear, regions: RegionSet) => void
): () => ReadYear | null {
  let read: { regions: RegionSet; year: ReadYear | null } | null = null
  return () => {
    const regions = sources.regionSet
    if (regions === null) return null
    if (read?.regions === regions) return read.year
    const authored = regions.authored
    const grid = sources.heightmap?.meta
    let year: ReadYear | null = null
    if (authored !== undefined && grid !== undefined) {
      const homage = homageLevels(authored.year.registry.polities)
      const aspect = grid.width / grid.height
      year = {
        locator: createTerritoryLocator({ regions: regions.regions, homage, aspect }),
        homage,
      }
    }
    read = { regions, year }
    if (year !== null) onRead(year, regions)
    return year
  }
}

/**
 * The colour the fills paint a territory at a level: that of any region showing as it there.
 * @param sources - the map's sources, for the tints by level
 * @param regions - the year's regions
 * @param showsAs - whether a region's polity shows as the territory at the level
 * @param level - the level
 * @returns the colour, or `null` when no region shows as it or that region has no fill
 */
function tintOf(
  sources: BannerLayerDeps['sources'],
  regions: RegionSet,
  showsAs: (polityId: string) => boolean,
  level: number
): RgbColor | null {
  const levels = sources.tintLevels
  const tints = levels?.[Math.min(level, levels.length - 1)]
  const index = regions.regions.findIndex(
    ({ polityId }) => polityId !== undefined && showsAs(polityId)
  )
  return index < 0 ? null : (tints?.[index] ?? null)
}

/**
 * The describer of the year's territories, each in the colour the fills paint it at a level.
 * @param sources - the map's sources
 * @param year - the year's reading
 * @returns the describer: a territory at a level, or `null` when the year does not hold it
 */
function describerOf(
  sources: BannerLayerDeps['sources'],
  year: () => ReadYear | null
): (id: string, level: number) => DescribedTerritory | null {
  return (id, level) => {
    const regions = sources.regionSet
    const read = year()
    const polity = regions?.authored?.year.registry.polities.find((entry) => entry.id === id)
    if (regions === null || read === null || polity === undefined) return null
    const tint = tintOf(
      sources,
      regions,
      (polityId) => read.homage.ancestorAt(polityId, level) === id,
      level
    )
    // A people drawn with no fill — a tribe — wears its own colour from the registry, the one its band is drawn in (the
    // dev, 2026-12-01: a banner for the peoples too, so for those the map does not fill).
    const colour = tint === null ? (polity.colour ?? null) : cssOf(tint)
    return { name: polity.name, rank: polity.rank, colour }
  }
}

/**
 * The banner's own lights (the dev, 2026-12-01: *"the banners should have their own lighting, it is dark"*): the
 * icons' rig made brighter — a key and a sky that light its faces, a counter-light from the camera itself, as the
 * buildings have — in the overlay's scene, so they light the banner alone. First values, to tune on sight.
 */
export const BANNER_LIGHTING: IconLighting = {
  rim: 3,
  key: 2.6,
  sky: 1.1,
  counter: 1,
  counterFrom: [0, 1, 10],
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
    describe: describerOf(deps.sources, year),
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
 * Build the banner's layer.
 * @param deps - the sources, the relief, the canvas
 * @returns the layer, its banner hidden until the pointer rests on a territory
 */
export function createBannerLayer(deps: BannerLayerDeps): BannerLayer {
  const banner = createTerritoryBanner({ makeCanvas: deps.makeCanvas, pixelRatio: deps.pixelRatio })
  // The banner and its lights, held apart: the lights turn with the camera, the banner about its upright. Shown only
  // with the banner, so the overlay's pass is skipped while none shows.
  const lights = createIconLights(BANNER_LIGHTING)
  const object = new Group().add(lights, banner.object)
  object.visible = false
  const idle = deps.idle ?? whenIdle
  let disposed = false
  let current: RegionSet | null = null
  const year = yearReader(deps.sources, (read, regions) => {
    current = regions
    warmUp(banner, { read, regions }, { idle, wanted: () => !disposed && current === regions })
  })
  const hover = hoverOver(deps, year, { banner, object })
  const soil = createBannerSoil(groundAtFrom(deps.projection))
  return {
    object,
    soil: soil.object,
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
