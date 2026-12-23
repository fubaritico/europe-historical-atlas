import { similarTerritories } from '@europe-historical-atlas/core/data/similarTerritories'

import type { PolityDraft } from './polityDraft'
import type { WikidataView } from './wikidataView'
import type { ContentTerritory } from '@europe-historical-atlas/core/data/contentFormat'
import type { TerritoryNames } from '@europe-historical-atlas/core/data/similarTerritories'

/**
 * The CMS's records to show before a polity is added to it (CARTO-794): those whose name resembles its own, so a record
 * that exists is not created twice. **Only where no identifier answers** (the dev, 2026-12-23): a polity tied to a
 * territory, or whose Wikidata item a territory has, needs no look at the names.
 * @param draft - the form's values
 * @param view - what Wikidata says about the item typed: its names are compared too
 * @param nameEn - the English name typed for the CMS
 * @param names - the names of the CMS's territories
 * @returns the records, the closest first
 */
export function resemblingRecords(
  draft: Pick<PolityDraft, 'name' | 'territory' | 'wikidata'>,
  view: WikidataView,
  nameEn: string,
  names: TerritoryNames<ContentTerritory>
): ContentTerritory[] {
  if (draft.territory !== null) return []
  const item = draft.wikidata.trim()
  if (item !== '' && names.entries.some(({ territory }) => territory.wikidata === item)) return []
  const labels = view.kind === 'found' ? view.facts.labels : null
  return similarTerritories([draft.name, nameEn, labels?.fr ?? '', labels?.en ?? ''], names)
}
