import {
  idsOnMap,
  isIdentified,
  sameTerritory,
} from '@europe-historical-atlas/core/data/territoryMatch'

import { NO_HOLDER, holderKey } from '../../../../state/citiesSlice'
import { territoryKey } from '../../../../state/holderMatch'

import type { CityHolder, CityMark } from '../../../../state/citiesSlice'
import type { TerritoryRow } from '../../../utils/territoryRows'

/** A territory of the map, as the advanced filters list it — a row of {Territories}, with what ticking it means. */
export interface MapHolderChoice {
  /** The territory's id in the map — the box's own key in the list. */
  readonly id: string
  /** Its name, verbatim. */
  readonly name: string
  /** How deep in the tree of groups, as {Territories} indents it. */
  readonly depth: number
  /** Its colour on the map, or `null` when the colour source has none. */
  readonly colour: string | null
  /**
   * Its key in the filter — its Wikidata id and its CMS territory's number (`holderMatch.territoryKey`) — or `null`
   * with neither: nothing to match the sources by.
   */
  readonly key: string | null
  /** How many cities of the year the sources give it. */
  readonly count: number
}

/** A holder the sources give that no territory of the map carries. */
export interface OffMapHolderChoice {
  /** Its key in the filter. */
  readonly key: string
  /** Its name, as entered. */
  readonly name: string
  /** How many cities of the year the sources give it. */
  readonly count: number
}

/** Everything the advanced filters offer for the year open. */
export interface HolderChoices {
  /** The territories of the map, in the order and tree of {Territories}. */
  readonly onMap: readonly MapHolderChoice[]
  /** The holders no territory of the map carries, by name. */
  readonly offMap: readonly OffMapHolderChoice[]
  /** How many cities of the year have no holder entered — « Sans détenteur ». */
  readonly noHolder: number
  /** Every key a box of the dialogue stands for: a key ticked outside it filters nothing. */
  readonly keys: ReadonlySet<string>
  /**
   * The box a city's holder is under — the key of the first territory of the map that is it, by the verdict's rule, else its
   * own key off the map — the one membership the counts and the filter both read (review of CARTO-591).
   * @param holder - the city's holder by the sources
   * @returns the key of its box
   */
  readonly boxOf: (holder: CityHolder | null) => string
}

/**
 * The row of the map a city's holder is, by the rule of the verdict (`core/data/territoryMatch`): Wikidata when both
 * carry an id, the CMS territory's number otherwise (CARTO-591). **Each holder looked for once**: the answer reads only
 * the holder's two ids, and ten thousand cities share a few hundred holders — walking the 753 rows of the 1400 for each
 * city took 0.6 s at every gesture (2026-12-08).
 * @param rows - the map's territories
 * @returns the lookup: the first row that is a holder, or `undefined`
 */
function rowFinder(
  rows: readonly TerritoryRow[]
): (holder: CityHolder | null) => TerritoryRow | undefined {
  const found = new Map<string, TerritoryRow | undefined>()
  const identified = rows.filter((row) => isIdentified(idsOnMap(row)))
  return (holder) => {
    if (holder === null || territoryKey(holder) === null) return undefined
    const key = `${holder.wikidata ?? ''}|${String(holder.territory ?? '')}`
    if (found.has(key)) return found.get(key)
    const row = identified.find((each) => sameTerritory(idsOnMap(each), holder))
    found.set(key, row)
    return row
  }
}

/**
 * What the advanced filters offer (CARTO-370, `s20`): the territories of the map as {Territories} lists them, then the holders
 * the sources give that no territory carries, then « Sans détenteur » — so that every city of the year can be reached.
 * Matched as the verdict is: by Wikidata id, by the CMS territory's number where one lacks an id (CARTO-591).
 * @param rows - the map's territories as {Territories} lists them (`territoryRows`), each with its Wikidata id and its number
 * @param cities - the cities of the year open
 * @returns the choices and how many cities each holds
 */
export function holderChoices(
  rows: readonly TerritoryRow[],
  cities: readonly CityMark[]
): HolderChoices {
  const onRow = new Map<string, number>()
  const offCounts = new Map<string, number>()
  const names = new Map<string, CityHolder>()
  const rowOf = rowFinder(rows)
  for (const city of cities) {
    const row = rowOf(city.holder)
    if (row !== undefined) {
      onRow.set(row.id, (onRow.get(row.id) ?? 0) + 1)
      continue
    }
    const key = holderKey(city.holder)
    offCounts.set(key, (offCounts.get(key) ?? 0) + 1)
    if (city.holder !== null && !names.has(key)) names.set(key, city.holder)
  }
  const onMap = rows.map((row): MapHolderChoice => {
    const key = territoryKey(idsOnMap(row))
    return {
      id: row.id,
      name: row.name,
      depth: row.depth,
      colour: row.colour,
      key,
      count: key === null ? 0 : (onRow.get(row.id) ?? 0),
    }
  })
  const mapKeys = new Set(onMap.flatMap(({ key }) => (key === null ? [] : [key])))
  const offMap = [...names]
    .map(([key, holder]) => ({ key, name: holder.name, count: offCounts.get(key) ?? 0 }))
    .sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }))
  return {
    onMap,
    offMap,
    noHolder: offCounts.get(NO_HOLDER) ?? 0,
    keys: new Set([...mapKeys, ...offMap.map(({ key }) => key), NO_HOLDER]),
    boxOf: (holder) => {
      const row = rowOf(holder)
      return (row === undefined ? null : territoryKey(idsOnMap(row))) ?? holderKey(holder)
    },
  }
}
