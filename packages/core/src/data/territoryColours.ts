import { hexToRgb } from '../utils/color'

import { collectBorderEdges } from './borderGraph'
import { chooseColorSlots } from './regionRaster'
import { openYearDocument } from './yearDocument'
import { isUncoloured } from './yearFormat'

import type { HomageLevels } from './homageLevels'
import type { Region } from './regionSource'
import type { YearDocument } from './yearDocument'
import type { AuthoredYear } from './yearFormat'
import type { RgbColor } from '../utils/color'

/**
 * The colour each territory of a document is painted in — its own when the author pinned one, otherwise a
 * palette slot none of its neighbours uses (`s02`: *"explicit when given, palette-by-adjacency
 * otherwise"*), and none at all when the author chose `none` (CARTO-445).
 *
 * **Neighbours are read off the shared anchors, not off a raster.** The atlas finds adjacency by scanning
 * a rasterised grid, which costs about 825 ms a year (`H-08`); a document already says who touches whom,
 * exactly, through the edges two rings run over together. Same greedy choice as the atlas
 * (`chooseColorSlots`), so the two applications agree on what "automatic" means.
 *
 * **What it does not read**: the atlas's name rules (`REGION_COLOR_RULES`). An authored year carries its
 * pins in `colour`, which the territory form sets; a name matching "France" is not a pin here.
 */

/**
 * Who touches whom, by territory index: two territories are neighbours when their rings share an edge.
 * @param doc - the document to read
 * @returns one set of neighbour indices per territory, parallel to `doc.territories`
 */
export function territoryNeighbours(doc: YearDocument): Set<number>[] {
  const indexOf = new Map(doc.territories.map((territory, index) => [territory.id, index]))
  const neighbours = doc.territories.map(() => new Set<number>())
  for (const edge of collectBorderEdges(doc).values()) {
    const owners = edge.owners.map((id) => indexOf.get(id)).filter((index) => index !== undefined)
    for (const a of owners) for (const b of owners) if (a !== b) neighbours[a]?.add(b)
  }
  return neighbours
}

/**
 * Every territory's colour, by id — **an uncoloured territory has none** (CARTO-445): it takes no palette slot, as a pinned
 * one does not, and every painter skips a territory the map leaves out.
 * @param doc - the document to read
 * @param palette - the automatic palette, in preference order; never empty, which the type holds
 * @returns the `#rrggbb` each coloured territory is painted in
 */
export function territoryColours(
  doc: YearDocument,
  palette: readonly [string, ...string[]]
): Map<string, string> {
  const slots = chooseColorSlots(
    territoryNeighbours(doc),
    // Any colour the author set takes no slot — a pin, and `none` too (CARTO-445), on purpose: an uncoloured territory
    // never pushes a neighbour off the slot it would have had.
    doc.territories.map((territory) => territory.colour !== null),
    palette.length
  )
  const coloured = doc.territories.flatMap((territory, index) =>
    isUncoloured(territory.colour) ? [] : [{ territory, index }]
  )
  // The two `??` are for the type checker, not for a case: `chooseColorSlots` fills every slot with an
  // index below `palette.length`, and the array is as long as the territories.
  return new Map(
    coloured.map(({ territory, index }) => [
      territory.id,
      territory.colour ?? palette[slots[index] ?? 0] ?? palette[0],
    ])
  )
}

/**
 * The territories drawn with no fill (CARTO-445), by id.
 * @param territories - a year's territories
 * @returns the ids of those whose colour is `none`
 */
export function uncolouredIds(
  territories: readonly { id: string; colour: string | null }[]
): Set<string> {
  return new Set(
    territories.filter((territory) => isUncoloured(territory.colour)).map(({ id }) => id)
  )
}

/**
 * The colour of each region of an authored year as the atlas receives it — the Cartographer's, territory by
 * territory, so the map the author published is painted as the one they drew.
 * @param authored - the year's three files
 * @param regions - the regions the atlas draws, each carrying the id of its territory
 * @param palette - the automatic palette, never empty — the atlas's live one, whose defaults are the
 *   Cartographer's
 * @returns one colour per region, in the regions' order — `null` for an uncoloured territory's (CARTO-445)
 * @throws when a region names no territory of the year — the adapter gives every region its id, so a miss is a
 *   defect, and a colour guessed for it would paint a territory in a neighbour's
 */
export function authoredRegionColours(
  authored: AuthoredYear,
  regions: readonly Pick<Region, 'territoryId'>[],
  palette: readonly [string, ...string[]]
): (RgbColor | null)[] {
  const byId = territoryColours(openYearDocument(authored), palette)
  const uncoloured = uncolouredIds(authored.registry.territories)
  return regions.map((region, index) => colourOfRegion(byId, uncoloured, region.territoryId, index))
}

/**
 * The colour of each region at every display level of homage (ATLAS-253) — level `k` paints a region in
 * the colour of its territory's ancestor at depth `min(k, depth)` (`homageLevels`), so from afar a vassal
 * wears its suzerain's colour, and a sub-vassal its direct suzerain's before its own.
 *
 * **It takes the colours, it does not derive them**: the atlas derives `territoryColours` once per year and
 * hands the same map to this and to the tribes' colours, so the neighbour graph is not walked twice.
 *
 * **The last level is {@link authoredRegionColours}, exactly**, when handed `territoryColours` of the same year
 * over the same palette — the atlas fully zoomed in shows what it showed before levels.
 * **An uncoloured territory leaves a region unpainted at every level it is worn** (CARTO-445): its own region close up,
 * and its vassals' from afar, while they wear its colour.
 * @param colours - every coloured territory's colour, by id — `territoryColours` of the year
 * @param uncoloured - the territories drawn with no fill — `uncolouredIds` of the year
 * @param regions - the regions the atlas draws, each carrying the id of its territory
 * @param homage - the year's homage read as levels, shared with the borders so a loop is said once
 * @returns one list per level, level 0 first and `homage.deepest` last, each one colour per region, `null` unpainted
 * @throws when a region names no territory of the year, as {@link authoredRegionColours} does
 */
export function authoredTintLevels(
  colours: ReadonlyMap<string, string>,
  uncoloured: ReadonlySet<string>,
  regions: readonly Pick<Region, 'territoryId'>[],
  homage: HomageLevels
): (RgbColor | null)[][] {
  const levels: (RgbColor | null)[][] = []
  for (let level = 0; level <= homage.deepest; level += 1)
    levels.push(
      regions.map((region, index) => {
        const own = region.territoryId
        return colourOfRegion(
          colours,
          uncoloured,
          own === undefined ? own : homage.ancestorAt(own, level),
          index
        )
      })
    )
  return levels
}

/**
 * One region's colour, looked up by the territory it is painted as.
 * @param byId - every coloured territory's colour
 * @param uncoloured - the territories drawn with no fill
 * @param territory - the territory the region is painted as, `undefined` when it carries none
 * @param index - the region's index, for the message
 * @returns the colour, `null` for an uncoloured territory
 * @throws when the territory has no colour and is not uncoloured — a region naming no territory of the year
 */
function colourOfRegion(
  byId: ReadonlyMap<string, string>,
  uncoloured: ReadonlySet<string>,
  territory: string | undefined,
  index: number
): RgbColor | null {
  if (territory !== undefined && uncoloured.has(territory)) return null
  const colour = territory === undefined ? undefined : byId.get(territory)
  if (colour === undefined)
    throw new Error(
      `[atlas] region ${String(index)} names no territory of the year (${String(territory)})`
    )
  return hexToRgb(colour)
}
