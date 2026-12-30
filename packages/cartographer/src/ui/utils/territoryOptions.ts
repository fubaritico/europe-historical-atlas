import { cmsNameOf } from '@europe-historical-atlas/core/data/cmsName'

import type { DraftOption } from './territoryDraft'
import type { ContentTerritory } from '@europe-historical-atlas/core/data/contentFormat'

/**
 * The CMS's records as a search offers them: by their CMS name, « royaume de Pologne 1386-1569 »
 * (CMS-804).
 * @param records - the records
 * @param labelled - the line's words, from the CMS name and the number
 * @returns one option a record
 */
export function territoryOptions(
  records: readonly ContentTerritory[],
  labelled: (values: { name: string; id: string }) => string
): DraftOption[] {
  return records.map((record) => {
    const id = String(record.id)
    return {
      value: id,
      label: labelled({ name: cmsNameOf(record), id }),
    }
  })
}
