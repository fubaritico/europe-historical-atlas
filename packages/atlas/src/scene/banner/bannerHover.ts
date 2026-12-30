/**
 * What the reader's pointer asks of the banner (ATLAS-611), as a rule with no drawing in it: the point the pointer
 * rests on, and the level of homage the zoom shows, give the territory to show — **the deepest the zoom shows** (the
 * dev, 2026-12-01) — or none. The banner changes only when the territory or the level does, so moving within a
 * country never redraws it, and zooming into a realm until its vassals are revealed hands the banner to the vassal
 * under the pointer.
 *
 * **What is said when a territory cannot be shown** (`rules/error-handling.md`): a rank with no degree — one
 * not scored yet, one outside the list, or no rank at all — or a territory with no colour, on the map nor in the registry,
 * shows no banner, and says why once per territory in the console. The peoples drawn with no fill have one since
 * 2026-12-01, in their registry's colour (`mapBannerLayer`); the ranks missing are the dev's to enter
 * (`files/plans/atlas/banner-ranks-to-enter.md`).
 */

import { bannerDegreeOf, bannerLines } from '@europe-historical-atlas/core/data/bannerName'

import { finialOf } from './meshes/finials'

import type { ShownBanner, TerritoryBanner } from './territoryBanner'
import type { WorldPoint } from '../relief/drapeProjection'
import type { UvPoint } from '@europe-historical-atlas/core/data/coastlineSource'
import type { TerritoryLocator } from '@europe-historical-atlas/core/data/territoryAt'

/** A territory, as the banner needs it. */
export interface DescribedTerritory {
  /** Its formal name, in the page's language where the contribution has it, else as the registry writes it. */
  readonly name: string
  /** The title to write over it, « Province de »; `null` where none is written (`core/data/rankTitle`, `bannerYear`). */
  readonly title: string | null
  /** Its rank, as the registry writes it — `null` where the registry gives none. */
  readonly rank: string | null
  /** Its cloth's colour, as a CSS colour — `null` when neither the map nor the registry gives one. */
  readonly colour: string | null
}

/** What the hover reads. */
export interface BannerHoverDeps {
  /** The year's territories, or `null` before a year drawn in the Cartographer is in. */
  readonly locator: () => TerritoryLocator | null
  /**
   * A territory as the year writes it.
   * @param id - its territory id
   * @param level - the level it is shown at, for its colour
   * @returns it, or `null` when the year does not know it
   */
  readonly describe: (id: string, level: number) => DescribedTerritory | null
  /**
   * A point of the grid on the relief.
   * @param point - the point
   * @returns its place in the world, before the exaggeration
   */
  readonly ground: (point: UvPoint) => WorldPoint
  /** The banner it shows and hides. */
  readonly banner: Pick<TerritoryBanner, 'show' | 'hide'>
  /**
   * Say why a territory has no banner.
   * @param message - the reason
   */
  readonly warn: (message: string) => void
}

/** The hover, as the map's layers drive it. */
export interface BannerHover {
  /**
   * The pointer rests on a point, or has left the land.
   * @param point - the point in grid coordinates, or `null` off the map, while dragging, or gone
   */
  point: (point: UvPoint | null) => void
  /**
   * The level of homage this frame shows — and, read each frame, whether the year changed under a resting pointer.
   * @param detail - the display level, continuous — the banner follows the level it rounds to
   */
  setDetail: (detail: number) => void
  /**
   * Whether the level of detail raises banners (the dev, 2026-12-01: from level 2 on, `detail/detailLevels`) — read each
   * frame; lowered, the banner shown is taken down and none rises until it is raised again.
   * @param raised - `true` where the level shows banners
   */
  setRaised: (raised: boolean) => void
}

/**
 * A sayer that says once per territory why it has no banner.
 * @param warn - where it is said
 * @returns the sayer: a territory and why
 */
function onceForEach(warn: (message: string) => void): (id: string, reason: string) => void {
  const said = new Set<string>()
  return (id, reason) => {
    if (said.has(id)) return
    said.add(id)
    warn(`[Atlas] no banner for ${id}: ${reason}`)
  }
}

/**
 * The banner of a territory at a level.
 * @param deps - the hover's reads
 * @param at - the territory, the level, the year's territories
 * @param at.id - the territory
 * @param at.level - the level shown
 * @param at.locator - the year's territories
 * @param refuse - where a territory that cannot be shown is said
 * @returns what the banner shows, or `null` when it cannot be shown
 */
function bannerOf(
  deps: Pick<BannerHoverDeps, 'describe' | 'ground'>,
  at: { id: string; level: number; locator: TerritoryLocator },
  refuse: (id: string, reason: string) => void
): ShownBanner | null {
  const { id, level, locator } = at
  const territory = deps.describe(id, level)
  const centre = locator.centreOf(id, level)
  if (territory === null) {
    refuse(id, 'the year does not describe it')
    return null
  }
  if (centre === null) {
    refuse(id, `the year's outlines give it no centre at level ${String(level)}`)
    return null
  }
  const { rank } = territory
  const degree = rank === null ? null : bannerDegreeOf(rank)
  if (rank === null || degree === null) {
    refuse(id, `its rank « ${rank ?? 'none'} » has no score`)
    return null
  }
  if (territory.colour === null) {
    refuse(id, 'it has no colour, on the map nor in the registry')
    return null
  }
  return {
    // Its size by its degree, its finial by its rank (the dev, 2026-12-01).
    degree,
    finial: finialOf(rank, degree),
    colour: territory.colour,
    name:
      territory.title === null
        ? bannerLines(territory.name)
        : { lines: [territory.title, territory.name], titled: true },
    ground: deps.ground(centre),
  }
}

/** A territory at a level, read in a year: what the banner shows. */
interface ShownTerritory {
  /** The territory. */
  readonly id: string
  /** The level it is shown at. */
  readonly level: number
  /** The year it is read in. */
  readonly locator: TerritoryLocator
}

/**
 * Whether the banner already shows a territory, so the same answer is not drawn again.
 * @param shown - what it shows, or `null`
 * @param asked - what is asked
 * @returns `true` when they are the same territory, level and year
 */
function isShown(shown: ShownTerritory | null, asked: ShownTerritory): boolean {
  return shown?.id === asked.id && shown.level === asked.level && shown.locator === asked.locator
}

/**
 * Build the hover, banners raised until the first frame says otherwise — the frame tells it before any pointer can rest
 * (`frameLayers`).
 * @param deps - the territories, their descriptions, the relief, the banner
 * @returns the hover
 */
export function createBannerHover(deps: BannerHoverDeps): BannerHover {
  let pointed: UvPoint | null = null
  let level = 0
  let raised = true
  // The year's territories last read: another year, and the banner is asked again where the pointer rests.
  let year: TerritoryLocator | null = null
  // The territory, level and year the banner shows, so the same answer is not drawn again.
  let shown: ShownTerritory | null = null
  const refuse = onceForEach(deps.warn)

  /**
   * The territory under the pointer at the level, with the year it is read in.
   * @returns them, or `null` off the land or before a year
   */
  const under = (): { id: string; locator: TerritoryLocator } | null => {
    const locator = deps.locator()
    if (!raised || pointed === null || locator === null) return null
    const id = locator.territoryAt(pointed, level)
    return id === null ? null : { id, locator }
  }

  /** Show the territory under the pointer at the level, or none. */
  const update = (): void => {
    const found = under()
    if (found !== null && isShown(shown, { ...found, level })) return
    const banner = found === null ? null : bannerOf(deps, { ...found, level }, refuse)
    if (found === null || banner === null) {
      if (shown !== null) deps.banner.hide()
      shown = null
      return
    }
    shown = { ...found, level }
    deps.banner.show(banner)
  }

  return {
    point(point): void {
      pointed = point
      update()
    },
    setDetail(detail): void {
      const rounded = Math.max(0, Math.round(detail))
      const locator = deps.locator()
      if (rounded === level && locator === year) return
      level = rounded
      year = locator
      update()
    },
    setRaised(next): void {
      if (next === raised) return
      raised = next
      update()
    },
  }
}
