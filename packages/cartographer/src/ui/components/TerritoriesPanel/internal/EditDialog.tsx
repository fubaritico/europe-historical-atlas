import { TerritoryDialog } from './TerritoryDialog'

import type { CartographerStoreHook } from '../../../../state/store'
import type { WikidataSource } from '../../../../wikidata/wikidataSource'
import type { YearTerritory } from '@europe-historical-atlas/core/data/yearFormat'

/**
 * The dialogue editing a territory — mounted per territory, so the form opens filled with that territory's values
 * (`s07`). None while nothing is edited.
 * @param props - the store, the territory edited, and how the dialogue closes
 * @param props.store - the store holding the document
 * @param props.edited - the territory edited, or `null`
 * @param props.onEdited - close it
 * @param props.wikidata - where the form reads Wikidata from
 * @returns the dialogue, or nothing
 */
export function EditDialog({
  store,
  edited,
  onEdited,
  wikidata,
}: {
  store: CartographerStoreHook
  edited: YearTerritory | null
  onEdited: () => void
  wikidata: WikidataSource
}) {
  // Render
  return edited === null ? null : (
    <TerritoryDialog
      key={edited.id}
      store={store}
      editing={edited}
      isOpen
      onClose={onEdited}
      wikidata={wikidata}
    />
  )
}
