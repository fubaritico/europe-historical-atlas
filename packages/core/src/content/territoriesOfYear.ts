/**
 * The territories of the CMS present in a year (CARTO-736): what « Importer des pays » lists for the map's year, so a
 * map of 1400 is not offered the peoples of 500.
 *
 * A territory carries no date of its own in most of the base: what says it exists in a year is what the contribution
 * entered for that year. **A territory is present when one of three things says so**: a city sheet of the year names it
 * in its chain (its own territory or one above it); a « sous l'autorité de » element in force that year names it, as its
 * territory or its suzerain, whatever the element's nature; or its own dates of existence cover the year — a people entered
 * with its dates and no city, no title.
 */

import { indexOfContentElements } from '../data/contentElements'
import { elementsInForce } from '../data/territoryChain'

import type { YearSheets } from '../data/yearContentSource'

/**
 * Whether a territory's own dates cover a year: both given and around it, or one given and the year on its side.
 * @param from - the year it exists from, `null` or absent when the CMS gives none
 * @param to - the year it exists to, `null` or absent when the CMS gives none
 * @param year - the year
 * @returns `true` when at least one date is given and none excludes the year
 */
function datesCover(
  from: number | null | undefined,
  to: number | null | undefined,
  year: number
): boolean {
  const start = from ?? null
  const end = to ?? null
  if (start === null && end === null) return false
  return (start === null || start <= year) && (end === null || year <= end)
}

/**
 * The territories the year's city sheets name in their chains: each one's own territory and those above it.
 * @param cities - the year's sheets
 * @returns the territory numbers
 */
function ofCities(cities: YearSheets['cities']): number[] {
  return cities.flatMap(({ chain }) =>
    (chain ?? []).flatMap(({ territories }) => territories.map(({ territory }) => territory))
  )
}

/**
 * The territories a « sous l'autorité de » element in force in the year names, as its territory or its suzerain,
 * whatever its nature.
 * @param elements - every element of the base
 * @param year - the year
 * @returns the territory numbers
 */
function ofElements(elements: YearSheets['elements'], year: number): number[] {
  const index = indexOfContentElements(elements)
  return [...index.keys()].flatMap((territory) =>
    elementsInForce(index, territory, year).flatMap((element) =>
      element.answersTo === 'suzerain' ? [territory, element.suzerain] : [territory]
    )
  )
}

/**
 * The numbers of the territories present in a year.
 * @param sheets - the year's sheets, the territories and the elements, as the year's reader gives them
 * @param year - the year
 * @returns the territory numbers
 */
export function territoriesOfYear(sheets: YearSheets, year: number): Set<number> {
  const dated = sheets.territories
    .filter(({ existsFrom, existsTo }) => datesCover(existsFrom, existsTo, year))
    .map(({ id }) => id)
  return new Set([...ofCities(sheets.cities), ...ofElements(sheets.elements, year), ...dated])
}
