import { cmsNameOf } from '@europe-historical-atlas/core/data/cmsName'

import type { DraftOption } from './polityDraft'
import type { ContentTerritory } from '@europe-historical-atlas/core/data/contentFormat'

/**
 * The CMS's territories as a search offers them: by their CMS name, « royaume de Pologne 1386-1569 »
 * (CMS-804).
 * @param territories - the territories
 * @param labelled - the line's words, from the CMS name and the number
 * @returns one option a territory
 */
export function territoryOptions(
  territories: readonly ContentTerritory[],
  labelled: (values: { name: string; id: string }) => string
): DraftOption[] {
  return territories.map((territory) => {
    const id = String(territory.id)
    return {
      value: id,
      label: labelled({ name: cmsNameOf(territory), id }),
    }
  })
}
