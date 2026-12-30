/**
 * What the map shows for a level of detail, and the fade toward it in time (`files/plans/atlas/detail-levels.md`): at a
 * stop, every value slides to the new level's in {@link DETAIL_FADE_SECONDS}, whatever the wheel does meanwhile.
 */

import { CITY_IMPORTANCES } from '@europe-historical-atlas/core/data/cityImportance'

import { DETAIL_LEVELS, levelAt, nameReachAt } from './detailLevels'

import type { DetailLevel } from './detailLevels'
import type { CityImportance } from '@europe-historical-atlas/core/data/cityImportance'

/** How long a change of level takes to fade in, in seconds: 0.35 first, then « un petit peu plus doux » (the dev, 31/10). */
export const DETAIL_FADE_SECONDS = 0.6

/**
 * The longest time between two frames a fade counts (ATLAS-304, review QUAL-001): the map draws only when something
 * changes, so the frame after a rest may come seconds after the last — counted whole, the fade would land at once. A
 * fade at 20 frames a second or more is unchanged.
 */
export const FADE_GAP_SECONDS = 0.05

/**
 * The time a fade counts between two frames: none backward, never more than {@link FADE_GAP_SECONDS}.
 * @param seconds - the time since the last frame drawn
 * @returns the time the fade advances by
 */
function fadeGap(seconds: number): number {
  return Math.min(Math.max(0, seconds), FADE_GAP_SECONDS)
}

/** The values the layers read, each `0` hidden to whole. */
export interface DetailView {
  /** The share of their opacity the countries' names keep. */
  watermark: number
  /** The homage shown, in levels: `0` none, `1` the direct vassals, up to the year's deepest level. */
  vassals: number
  /** Each order's points, `0` to `1`. */
  cityPoints: Record<CityImportance, number>
  /** Each order's names, `0` to `1`. */
  cityNames: Record<CityImportance, number>
  /** How far a city shows whole, as a share of the camera's distance (`cities/nameReach`) — the zoom's, not faded. */
  nameReach: number
  /** How much the cities' fading with the distance counts, `0` at a level with no reach — faded in time. */
  reachShare: number
  /** Whether the cities are drawn over the countries' names — an order, not faded: it turns at the level's change. */
  citiesOverNames: boolean
  /** How close up the line work looks, `0` afar to `1` close — faded in time at a level's change, as the rest. */
  closeness: number
  /** Whether the territory's banner rises under the pointer — an order, not faded: it turns at the level's change. */
  banner: boolean
}

const share = (orders: readonly CityImportance[]): Record<CityImportance, number> =>
  Object.fromEntries(
    CITY_IMPORTANCES.map((order) => [order, orders.includes(order) ? 1 : 0])
  ) as Record<CityImportance, number>

/**
 * What a level shows, as values.
 * @param level - the level
 * @param deepest - the year's deepest level of homage
 * @param vassalsByLevel - the vassals revealed by level (the panel's switch); off, every vassal shows at every level
 * @returns its values
 */
export function viewOf(level: DetailLevel, deepest: number, vassalsByLevel: boolean): DetailView {
  const depth = Math.max(0, deepest)
  const vassals = vassalsByLevel ? Math.min(level.vassals, depth) : depth
  return {
    watermark: level.watermark,
    vassals,
    cityPoints: share(level.cityPoints),
    cityNames: share(level.cityNames),
    nameReach: level.nameReach[0],
    reachShare: Number.isFinite(level.nameReach[0]) ? 1 : 0,
    citiesOverNames: level.citiesOverNames,
    closeness: level.closeness,
    banner: level.banner,
  }
}

/**
 * One value moved toward its target by at most a step — a linear fade, so each change takes the same time.
 * @param value - where it is
 * @param target - where it goes
 * @param step - how far it may move this frame
 * @returns where it is now
 */
function toward(value: number, target: number, step: number): number {
  return value < target ? Math.min(target, value + step) : Math.max(target, value - step)
}

/**
 * A view moved toward another for a lapse of time: each value covers its whole range in {@link DETAIL_FADE_SECONDS}.
 * @param current - the view shown
 * @param target - the level's view
 * @param seconds - the time since the last frame
 * @param ranks - how many ranks of vassals this change opens or closes: the vassals' range, one at least
 * @returns the view to show
 */
export function fadeView(
  current: DetailView,
  target: DetailView,
  seconds: number,
  ranks: number
): DetailView {
  const step = Math.max(0, seconds) / DETAIL_FADE_SECONDS
  const each = (
    from: Record<CityImportance, number>,
    to: Record<CityImportance, number>
  ): Record<CityImportance, number> =>
    Object.fromEntries(
      CITY_IMPORTANCES.map((order) => [order, toward(from[order], to[order], step)])
    ) as Record<CityImportance, number>
  const reachShare = toward(current.reachShare, target.reachShare, step)
  return {
    watermark: toward(current.watermark, target.watermark, step),
    vassals: toward(current.vassals, target.vassals, step * Math.max(1, ranks)),
    cityPoints: each(current.cityPoints, target.cityPoints),
    cityNames: each(current.cityNames, target.cityNames),
    // The reach is the zoom's, progressive within a level: it takes the target's at once. A level with none is entered in
    // the time of the fade: the last reach holds until it counts for nothing, or the far cities would spring back.
    nameReach:
      Number.isFinite(target.nameReach) || reachShare === 0 ? target.nameReach : current.nameReach,
    reachShare,
    citiesOverNames: target.citiesOverNames,
    closeness: toward(current.closeness, target.closeness, step),
    banner: target.banner,
  }
}

/** A frame's view of the level of detail, and the dashes' scale the level holds. */
export interface DetailFrame extends DetailView {
  /**
   * Screen pixels per world unit the borders' dashes are measured with — **taken when the level is entered and held
   * while it lasts** (the dev, 2026-11-09: the dashes crawled at every zoom; _"it must change by step with the rest"_):
   * within a level the dashes lie fixed on the ground and grow with it, and they are laid again at the next level only.
   */
  dashPixelsPerUnit: number
}

/** The level of detail across frames: the level chosen, and the view fading toward it. */
export interface DetailState {
  /**
   * The view for this frame: the level the zoom chooses, and how far the fade toward it has come.
   * @param zoom - the camera's zoom in `[0, 1]`
   * @param seconds - the time since the map started
   * @param deepest - the year's deepest level of homage
   * @param vassalsByLevel - the panel's switch for the vassals
   * @param pixelsPerUnit - screen pixels per world unit where the camera looks, this frame
   * @returns the view, and the dashes' scale its level holds
   */
  frame(
    zoom: number,
    seconds: number,
    deepest: number,
    vassalsByLevel: boolean,
    pixelsPerUnit: number
  ): DetailFrame
}

/**
 * The level of detail, starting on the first frame's level with no fade — the startup fades the map in by itself.
 * @param levels - the pyramid, furthest first
 * @returns its state
 */
export function createDetailState(levels: readonly DetailLevel[] = DETAIL_LEVELS): DetailState {
  let level = 0
  let view: DetailView | null = null
  let last = 0
  // The ranks of vassals the change under way covers, held while it lasts: one rank or three take the fade's time.
  let ranks: { target: number; span: number } | null = null
  // The dashes' scale and the level it was taken at: `null` before the first frame.
  let dashes: { level: number; scale: number } | null = null
  return {
    frame(zoom, seconds, deepest, vassalsByLevel, pixelsPerUnit) {
      level = levelAt(zoom, level, levels)
      if (dashes?.level !== level) dashes = { level, scale: pixelsPerUnit }
      const entry = levels[level]
      if (entry === undefined) throw new Error(`[Atlas] no level of detail ${String(level)}`)
      const target = {
        ...viewOf(entry, deepest, vassalsByLevel),
        nameReach: nameReachAt(levels, level, zoom),
      }
      if (ranks?.target !== target.vassals)
        ranks = {
          target: target.vassals,
          span: Math.abs(target.vassals - (view?.vassals ?? target.vassals)),
        }
      view = view === null ? target : fadeView(view, target, fadeGap(seconds - last), ranks.span)
      last = seconds
      return { ...view, dashPixelsPerUnit: dashes.scale }
    },
  }
}
