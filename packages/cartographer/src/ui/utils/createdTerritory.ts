import type { TerritoryToAdd } from '../../persistence/cmsTerritory'
import type { ContentTerritory } from '@europe-historical-atlas/core/data/contentFormat'

/**
 * A territory just created, as the list of the CMS's territories holds it — so the form names it and finds it at once,
 * with no export of the base (CARTO-794).
 * @param id - the number the CMS gave it
 * @param territory - what was sent
 * @param record
 * @returns the territory
 */
export function createdTerritory(id: number, record: TerritoryToAdd): ContentTerritory {
  const { name, nameEn, kind, wikidata, existsFrom, existsTo } = record
  return {
    id,
    name,
    wikidata,
    kind,
    existsFrom,
    existsTo,
    names: [{ language: 'en', form: nameEn }],
  }
}
