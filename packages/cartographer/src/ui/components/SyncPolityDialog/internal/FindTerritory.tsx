import { useState } from 'react'

import { useCmsAddition } from '../../../hooks/useCmsAddition'
import { useTranslation } from '../../../hooks/useTranslation'
import { useWikidataItem } from '../../../hooks/useWikidataItem'
import { SYNC_POLITY_MESSAGES } from '../../../i18n/syncPolity'
import { asksEnglishName } from '../../../utils/addToCmsOffer'
import { draftOf } from '../../../utils/polityDraft'
import { territoryOptions } from '../../../utils/territoryOptions'
import { wikidataViewOf } from '../../../utils/wikidataView'
import { AddToCms, POLITY_FORM_MESSAGES, TerritoryField } from '../../PolityForm'

import { EnglishNameField } from './EnglishNameField'

import type { CartographerStoreHook } from '../../../../state/store'
import type { WikidataSource } from '../../../../wikidata/wikidataSource'
import type { YearPolity } from '@europe-historical-atlas/core/data/yearFormat'

/**
 * Put the keyboard in the search as it shows: the button that led here is gone. **Outside the component**, so React calls it
 * once, at the mount — one made at each render would take the focus back at every letter of the English name.
 * @param node - the search and the creation, or `null` as they go
 */
function focusSearch(node: HTMLElement | null): void {
  node?.querySelector('input')?.focus()
}

/**
 * The CMS's side when no identifier ties the polity to a territory (the dev, 2026-12-23): its territory looked for by its
 * name, and chosen — or created there, by the same « Ajouter au CMS » as the polity's form, its English name typed here
 * where neither the map nor Wikidata gives one (CARTO-794).
 * @param props - the polity and where the choice goes
 * @param props.store - the store the territories are read from
 * @param props.polity - the polity
 * @param props.wikidata - where Wikidata is read from, for the names of a territory created
 * @param props.onChoose - called with the number of the territory chosen or created
 * @returns the search and the creation
 */
export function FindTerritory({
  store,
  polity,
  wikidata,
  onChoose,
}: {
  store: CartographerStoreHook
  polity: YearPolity
  wikidata: WikidataSource
  onChoose: (territory: number) => void
}) {
  // Store
  const territories = store((state) => state.territories)

  // Context
  const t = useTranslation(SYNC_POLITY_MESSAGES)
  const form = useTranslation(POLITY_FORM_MESSAGES)

  // State
  const [nameEn, setNameEn] = useState('')
  const reading = useWikidataItem(wikidata, polity.wikidata ?? '')

  // Derived
  // Its number, if it carries one, is no territory's any more: it is not tied
  const held = { ...draftOf(polity), territory: null }
  const draft = held.nameEn === '' ? { ...held, nameEn } : held
  const view = wikidataViewOf(reading, draft, store.getState().document.year, [])

  const options = territoryOptions(territories, (values) => form('territoryLabel', values))

  // Handlers
  const choose = (value: string | null) => {
    if (value !== null) onChoose(Number(value))
  }

  const addition = useCmsAddition(
    store,
    draft,
    view,
    (field, value) => {
      if (field === 'territory') choose(value)
    },
    // Read live when the dialogue opened
    false
  )

  // Render
  return (
    <div className="sync-polity__find" ref={focusSearch}>
      <p className="sync-polity__text">{t('search', { name: polity.name })}</p>
      <TerritoryField options={options} value={null} onSelect={choose} />
      {addition !== null && asksEnglishName(held, view) && (
        <EnglishNameField value={nameEn} onChange={setNameEn} />
      )}
      {addition !== null && <AddToCms {...addition} />}
    </div>
  )
}
