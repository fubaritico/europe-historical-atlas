/**
 * The year on screen as the banner reads it (ATLAS-611): its territories and homage from the polities the
 * Cartographer drew (`regionSet.authored`, the polities not shown folded into their suzerain, CARTO-588), read once
 * per region set, and each territory in the colour the fills paint it at a level (`tintLevels`) — so the cloth is the
 * colour the reader sees under the pointer. A year read from the per-century payloads has no registry: no reading.
 */

import { homageLevels } from '@europe-historical-atlas/core/data/homageLevels'
import { polityNaming } from '@europe-historical-atlas/core/data/polityName'
import { rankTitle, writesRankTitles } from '@europe-historical-atlas/core/data/rankTitle'
import { createTerritoryLocator } from '@europe-historical-atlas/core/data/territoryAt'
import { isUncoloured } from '@europe-historical-atlas/core/data/yearFormat'

import { UNCOLOURED_CLOTH } from './settings'

import type { DescribedTerritory } from './bannerHover'
import type { MapSources } from '../../sources/mapSources'
import type { HomageLevels } from '@europe-historical-atlas/core/data/homageLevels'
import type { RegionSet } from '@europe-historical-atlas/core/data/regionSource'
import type { TerritoryLocator } from '@europe-historical-atlas/core/data/territoryAt'
import type { Locale } from '@europe-historical-atlas/core/i18n/locale'
import type { RgbColor } from '@europe-historical-atlas/core/utils/color'

/** What the banner reads of the map's sources: the year on screen, its colours, the grid. */
export type BannerYearSources = Pick<
  MapSources,
  'regionSet' | 'tintLevels' | 'heightmap' | 'territories'
>

/** The territories of a year and its homage, as the banner reads them. */
export interface ReadYear {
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
export function yearReader(
  sources: BannerYearSources,
  onRead: (read: ReadYear, regions: RegionSet) => void
): () => ReadYear | null {
  let read: { regions: RegionSet; year: ReadYear | null } | null = null
  return () => {
    const regions = sources.regionSet
    if (regions === null) return null
    if (read?.regions === regions) return read.year
    const authored = regions.authored
    const grid = sources.heightmap?.meta
    // No grid yet: nothing read, and nothing kept — the year is read once the relief is in (review QUAL-020).
    if (grid === undefined) return null
    let year: ReadYear | null = null
    if (authored !== undefined) {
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

/**
 * The colour the fills paint a territory at a level: that of any region showing as it there.
 * @param sources - the map's sources, for the tints by level
 * @param regions - the year's regions
 * @param showsAs - whether a region's polity shows as the territory at the level
 * @param level - the level
 * @returns the colour, or `null` when no region shows as it or that region has no fill
 */
function tintOf(
  sources: BannerYearSources,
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
 * @param locale - the page's language: the banner writes the country's name in it, as the map does (ATLAS-448)
 * @returns the describer: a territory at a level, or `null` when the year does not hold it
 */
export function describerOf(
  sources: BannerYearSources,
  year: () => ReadYear | null,
  locale: Locale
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
    // One known by its name alone has the colour « none », which is no cloth: it wears the plain one.
    const own = isUncoloured(polity.colour) ? UNCOLOURED_CLOTH : polity.colour
    const naming = polityNaming(polity, sources.territories, locale)
    return {
      name: naming.name,
      // Only on a map whose titles were read, and over a name in the page's language, the title's own.
      title:
        writesRankTitles(regions.year) && naming.origin === 'territory'
          ? rankTitle(naming.name, polity.rank, locale)
          : null,
      rank: polity.rank,
      colour: tint === null ? own : cssOf(tint),
    }
  }
}
