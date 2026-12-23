import { useMemo, useState } from 'react'

import { territoryNames } from '@europe-historical-atlas/core/data/similarTerritories'

import { addToCmsOffer, asksEnglishName } from '../utils/addToCmsOffer'
import { createdTerritory } from '../utils/createdTerritory'
import { resemblingRecords } from '../utils/resemblingRecords'

import { useAddToCms } from './useAddToCms'
import { useCmsChannel } from './useCmsChannel'

import type { CartographerStoreHook } from '../../state/store'
import type { AddToCmsProps, PolityFormField } from '../components/PolityForm'
import type { PolityDraft } from '../utils/polityDraft'
import type { WikidataView } from '../utils/wikidataView'

/**
 * « Ajouter au CMS » for the polity a dialogue edits (CARTO-498, CARTO-794): the English name typed where Wikidata gives
 * none, what is offered, and the territory created put in the store's list — so the form names it at once, and finds it
 * later even when the dialogue is cancelled: with no Wikidata item, its number is all that identifies it.
 * @param store - the store holding the CMS's territories
 * @param draft - the form's values
 * @param view - what Wikidata says about the item typed
 * @param onField - writes a field of the form
 * @param stale - whether the store's territories may miss some: the CMS could not be read
 * @returns what the form shows, or `null` online
 */
export function useCmsAddition(
  store: CartographerStoreHook,
  draft: PolityDraft,
  view: WikidataView,
  onField: (field: PolityFormField, value: string | null) => void,
  stale: boolean
): AddToCmsProps | null {
  // Store
  const territories = store((state) => state.territories)
  const sending = store((state) => state.cmsSending)

  // Store actions
  const setSending = store((state) => state.setCmsSending)

  // Context
  const channel = useCmsChannel()

  // State
  const [nameEn, setNameEn] = useState('')

  // Derived
  // The CMS's two thousand names, prepared once: only the comparison follows the typing
  const names = useMemo(() => territoryNames(territories), [territories])

  // Return
  return useAddToCms(channel, addToCmsOffer(draft, view, nameEn), {
    item: draft.wikidata,
    pending: { sending, setSending },
    over: {
      similar: {
        records: resemblingRecords(draft, view, nameEn, names),
        stale: stale && draft.territory === null,
        onTie: (territory) => {
          onField('territory', String(territory))
        },
      },
      nameEn: asksEnglishName(draft, view) ? { value: nameEn, onChange: setNameEn } : null,
    },
    onField,
    onCreated: (id, territory) => {
      const { territories: listed, setTerritories } = store.getState()
      setTerritories([...listed, createdTerritory(id, territory)])
    },
  })
}
