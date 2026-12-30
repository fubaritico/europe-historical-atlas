/**
 * The year on screen as the banner reads it (ATLAS-611): its territories and homage from the territories the
 * Cartographer drew (`regionSet.authored`, the territories not shown folded into their suzerain, CARTO-588), read once
 * per region set, and each territory in the colour the fills paint it at a level (`tintLevels`) — so the cloth is the
 * colour the reader sees under the pointer. A year read from the per-century payloads has no registry: no reading.
 */

import { homageLevels } from '@europe-historical-atlas/core/data/homageLevels'
import { rankTitle, writesRankTitles } from '@europe-historical-atlas/core/data/rankTitle'
import { createTerritoryLocator } from '@europe-historical-atlas/core/data/territoryAt'
import { territoryNaming } from '@europe-historical-atlas/core/data/territoryName'
import { unfilledIds } from '@europe-historical-atlas/core/data/tribes'
import { isUncoloured } from '@europe-historical-atlas/core/data/yearFormat'
import { drawnPeoples, peopleStages } from '@europe-historical-atlas/core/pipeline/peopleStages'

import { UNCOLOURED_CLOTH } from './settings'

import type { DescribedTerritory } from './bannerHover'
import type { MapSources } from '../../sources/mapSources'
import type { HomageLevels } from '@europe-historical-atlas/core/data/homageLevels'
import type { RegionSet } from '@europe-historical-atlas/core/data/regionSource'
import type { TerritoryLocator } from '@europe-historical-atlas/core/data/territoryAt'
import type { YearTerritory } from '@europe-historical-atlas/core/data/yearFormat'
import type { Locale } from '@europe-historical-atlas/core/i18n/locale'
import type { PeopleStage } from '@europe-historical-atlas/core/pipeline/peopleStages'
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
  /** The grounds its peoples are drawn as, over the levels each lasts — whose colour a people wears from afar. */
  readonly peoples: readonly PeopleStage[]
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
      const { territories } = authored.year.registry
      const homage = homageLevels(territories)
      const aspect = grid.width / grid.height
      year = {
        locator: createTerritoryLocator({ regions: regions.regions, homage, aspect }),
        homage,
        peoples: peopleStages(
          drawnPeoples(regions.regions, territories),
          unfilledIds(territories),
          homage
        ),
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
 * @param showsAs - whether a region's territory shows as the territory at the level
 * @param level - the level
 * @returns the colour, or `null` when no region shows as it or that region has no fill
 */
function tintOf(
  sources: BannerYearSources,
  regions: RegionSet,
  showsAs: (territoryId: string) => boolean,
  level: number
): RgbColor | null {
  const levels = sources.tintLevels
  const tints = levels?.[Math.min(level, levels.length - 1)]
  const index = regions.regions.findIndex(
    ({ territoryId }) => territoryId !== undefined && showsAs(territoryId)
  )
  return index < 0 ? null : (tints?.[index] ?? null)
}

/**
 * The cloth of a territory the map does not fill: its colour from the registry — or, for a people drawn from afar in one
 * ground with others, the colour of the one that stands for them.
 * @param territory - the territory
 * @param territories - the year's territories
 * @param peoples - the grounds its peoples are drawn as
 * @param level - the level
 * @returns the colour; the plain cloth for one with none
 */
function ownCloth(
  territory: YearTerritory,
  territories: readonly YearTerritory[],
  peoples: readonly PeopleStage[],
  level: number
): string | null {
  const ground = peoples.find(
    ({ members, from, until }) =>
      members.includes(territory.id) && from <= level && (until === null || level < until)
  )
  const { colour } = territories.find(({ id }) => id === ground?.territory) ?? territory
  return isUncoloured(colour) ? UNCOLOURED_CLOTH : colour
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
    const territories = regions?.authored?.year.registry.territories ?? []
    const territory = territories.find((entry) => entry.id === id)
    if (regions === null || read === null || territory === undefined) return null
    const tint = tintOf(
      sources,
      regions,
      (territoryId) => read.homage.ancestorAt(territoryId, level) === id,
      level
    )
    // A people drawn with no fill — a tribe — wears its own colour from the registry, the one its band is drawn in (the
    // dev, 2026-12-01: a banner for the peoples too, so for those the map does not fill).
    // One known by its name alone has the colour « none », which is no cloth: it wears the plain one.
    const own = ownCloth(territory, territories, read.peoples, level)
    const naming = territoryNaming(territory, sources.territories, locale)
    return {
      name: naming.name,
      // Only on a map whose titles were read, and over a name in the page's language, the title's own.
      title:
        writesRankTitles(regions.year) && naming.origin === 'territory'
          ? rankTitle(naming.name, territory.rank, locale)
          : null,
      rank: territory.rank,
      colour: tint === null ? own : cssOf(tint),
    }
  }
}
