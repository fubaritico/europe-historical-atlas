import { similarTerritories } from '@europe-historical-atlas/core/data/similarTerritories'

import type { TerritoryDraft } from './territoryDraft'
import type { WikidataView } from './wikidataView'
import type { ContentTerritory } from '@europe-historical-atlas/core/data/contentFormat'
import type { TerritoryNames } from '@europe-historical-atlas/core/data/similarTerritories'

/**
 * The CMS's records to show before a territory is added to it (CARTO-794): those whose name resembles its own, so a record
 * that exists is not created twice. **Only where no identifier answers** (the dev, 2026-12-23): a territory tied to a
 * record, or whose Wikidata item a record has, needs no look at the names.
 * @param draft - the form's values
 * @param view - what Wikidata says about the item typed: its names are compared too
 * @param names - the names of the CMS's records
 * @returns the records, the closest first
 */
export function resemblingRecords(
  draft: Pick<TerritoryDraft, 'name' | 'nameEn' | 'cmsId' | 'wikidata'>,
  view: WikidataView,
  names: TerritoryNames<ContentTerritory>
): ContentTerritory[] {
  if (draft.cmsId !== null) return []
  const item = draft.wikidata.trim()
  if (item !== '' && names.entries.some(({ territory: record }) => record.wikidata === item))
    return []
  const labels = view.kind === 'found' ? view.facts.labels : null
  return similarTerritories([draft.name, draft.nameEn, labels?.fr ?? '', labels?.en ?? ''], names)
}
