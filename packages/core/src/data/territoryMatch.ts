/**
 * How a map's territory and a record of the contribution are found to be one territory (CARTO-450, the dev's rule of
 * 2026-11-16: *« Wikidata, c'est notre première base. S'il n'y a pas Wikidata, c'est l'ID pour aller chercher la
 * province »*): by their Wikidata ids when both carry one; otherwise by the number of the CMS's territory — the
 * Thuringia of 1100 has no fair Wikidata item, its territory in the CMS has a number.
 */

/** What a territory is recognised by: its Wikidata id, and the number of its territory in the CMS. */
export interface TerritoryIds {
  /** Its Wikidata id, or `null` when it has none. */
  readonly wikidata: string | null
  /** The number of its territory in the CMS, absent when none is known. */
  readonly territory?: number
  /**
   * Never here: a map's territory writes its number so, and passed as it is it would be read as one with no number —
   * {@link idsOnMap} says it first.
   */
  readonly cmsId?: never
}

/**
 * What a territory of a map is recognised by: its Wikidata id, and the number of its record in the CMS when it carries
 * one. A map writes that number `cmsId`, the contribution `territory`: this is the one place the two names meet.
 * @param drawn - the map's territory
 * @param drawn.wikidata - its Wikidata id
 * @param drawn.cmsId - the number of its record in the CMS
 * @returns its ids
 */
export function idsOnMap(drawn: { wikidata: string | null; cmsId?: number }): TerritoryIds {
  return drawn.cmsId === undefined
    ? { wikidata: drawn.wikidata }
    : { wikidata: drawn.wikidata, territory: drawn.cmsId }
}

/**
 * Whether two territories are one: by Wikidata when both carry an id — two different ids are two territories, whatever
 * their numbers —, otherwise by the CMS's territory number when both carry one. Neither shared, they cannot be told
 * one.
 * @param a - one
 * @param b - the other
 * @returns whether they are the same territory
 */
export function sameTerritory(a: TerritoryIds, b: TerritoryIds): boolean {
  if (a.wikidata !== null && b.wikidata !== null) return a.wikidata === b.wikidata
  return a.territory !== undefined && a.territory === b.territory
}

/**
 * Whether a territory carries anything to be recognised by.
 * @param ids - its ids
 * @returns whether it has a Wikidata id or a CMS territory number
 */
export function isIdentified(ids: TerritoryIds): boolean {
  return ids.wikidata !== null || ids.territory !== undefined
}
