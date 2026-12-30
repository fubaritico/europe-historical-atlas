import { useState } from 'react'

import { useCmsAddition } from '../../../hooks/useCmsAddition'
import { useTranslation } from '../../../hooks/useTranslation'
import { useWikidataItem } from '../../../hooks/useWikidataItem'
import { SYNC_TERRITORY_MESSAGES } from '../../../i18n/syncTerritory'
import { asksEnglishName } from '../../../utils/addToCmsOffer'
import { draftOf } from '../../../utils/territoryDraft'
import { territoryOptions } from '../../../utils/territoryOptions'
import { wikidataViewOf } from '../../../utils/wikidataView'
import { AddToCms, TERRITORY_FORM_MESSAGES, TerritoryField } from '../../TerritoryForm'

import { EnglishNameField } from './EnglishNameField'

import type { CartographerStoreHook } from '../../../../state/store'
import type { WikidataSource } from '../../../../wikidata/wikidataSource'
import type { YearTerritory } from '@europe-historical-atlas/core/data/yearFormat'

/**
 * Put the keyboard in the search as it shows: the button that led here is gone. **Outside the component**, so React calls it
 * once, at the mount — one made at each render would take the focus back at every letter of the English name.
 * @param node - the search and the creation, or `null` as they go
 */
function focusSearch(node: HTMLElement | null): void {
  node?.querySelector('input')?.focus()
}

/**
 * The CMS's side when no identifier ties the territory to a record (the dev, 2026-12-23): its record looked for by its
 * name, and chosen — or created there, by the same « Ajouter au CMS » as the territory's form, its English name typed here
 * where neither the map nor Wikidata gives one (CARTO-794).
 * @param props - the territory and where the choice goes
 * @param props.store - the store the records are read from
 * @param props.territory - the territory
 * @param props.wikidata - where Wikidata is read from, for the names of a record created
 * @param props.onChoose - called with the number of the record chosen or created
 * @returns the search and the creation
 */
export function FindTerritory({
  store,
  territory,
  wikidata,
  onChoose,
}: {
  store: CartographerStoreHook
  territory: YearTerritory
  wikidata: WikidataSource
  onChoose: (record: number) => void
}) {
  // Store
  const records = store((state) => state.cmsTerritories)

  // Context
  const t = useTranslation(SYNC_TERRITORY_MESSAGES)
  const form = useTranslation(TERRITORY_FORM_MESSAGES)

  // State
  const [nameEn, setNameEn] = useState('')
  const reading = useWikidataItem(wikidata, territory.wikidata ?? '')

  // Derived
  // Its number, if it carries one, is no record's any more: it is not tied
  const held = { ...draftOf(territory), cmsId: null }
  const draft = held.nameEn === '' ? { ...held, nameEn } : held
  const view = wikidataViewOf(reading, draft, store.getState().document.year, [])

  const options = territoryOptions(records, (values) => form('territoryLabel', values))

  // Handlers
  const choose = (value: string | null) => {
    if (value !== null) onChoose(Number(value))
  }

  const addition = useCmsAddition(
    store,
    draft,
    view,
    (field, value) => {
      if (field === 'cmsId') choose(value)
    },
    // Read live when the dialogue opened
    false
  )

  // Render
  return (
    <div className="sync-territory__find" ref={focusSearch}>
      <p className="sync-territory__text">{t('search', { name: territory.name })}</p>
      <TerritoryField options={options} value={null} onSelect={choose} />
      {addition !== null && asksEnglishName(held, view) && (
        <EnglishNameField value={nameEn} onChange={setNameEn} />
      )}
      {addition !== null && <AddToCms {...addition} />}
    </div>
  )
}
